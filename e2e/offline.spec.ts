import { expect, test, type Page } from '@playwright/test'
import {
  buildPdfFile,
  bytesOf,
  openInstalled,
  readPdf,
  savePdfFile,
  serveBuild,
  type ServedBuild,
} from './helpers'

// Offline and updates (PLAN.md §4.9, §5.6), against the production build with its real
// service worker. Runs in the phone and desktop projects.

const sheet = (page: Page) => page.getByTestId('sheet')
const updateToast = (page: Page) => page.getByTestId('update-toast')

async function waitForSave(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
}

let served: ServedBuild | undefined
test.afterEach(async () => {
  await served?.close()
  served = undefined
})

test('after the first visit the app opens, edits and restores with the network off', async ({
  page,
  context,
}) => {
  await openInstalled(page)
  await context.setOffline(true)

  await page.reload()
  await expect(sheet(page)).toBeVisible()
  await page.getByLabel('Your business name').fill('Offline Traders')
  await waitForSave(page)

  await page.reload()
  await expect(page.getByLabel('Your business name')).toHaveValue('Offline Traders')
  // Fonts come from the cache too, not a fallback.
  expect(await page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true)
})

test('a PDF file is made with the network off', async ({ page, context, isMobile }) => {
  await openInstalled(page)
  await context.setOffline(true)
  await page.reload()
  await expect(sheet(page)).toBeVisible()
  await page.getByLabel('Your business name').fill('Offline Traders')

  // The PDF code loads only now, from the offline cache.
  await buildPdfFile(page, isMobile)
  const pdf = readPdf(await bytesOf(await savePdfFile(page, isMobile)))
  expect(pdf.pages).toBe(1)
})

test('a new version waits for Update now, then keeps what was typed', async ({ page }) => {
  served = await serveBuild()
  await openInstalled(page, served.url)
  await served.publishNewVersion(page)

  await expect(updateToast(page)).toContainText('A new version of Invoicer is ready.')
  await page.getByLabel('Your business name').fill('Typed before updating')

  await Promise.all([
    page.waitForEvent('load'),
    updateToast(page).getByRole('button', { name: 'Update now' }).click(),
  ])
  await expect(sheet(page)).toBeVisible()
  await expect(page.getByLabel('Your business name')).toHaveValue('Typed before updating')
  await expect(updateToast(page)).toHaveCount(0)
})

test('a new version never reloads the page by itself', async ({ page, context }) => {
  served = await serveBuild()
  await openInstalled(page, served.url)
  const other = await context.newPage()
  await openInstalled(other, served.url)
  // Survives only as long as the page is not reloaded.
  await other.evaluate(() => {
    ;(window as Window & { notReloaded?: boolean }).notReloaded = true
  })

  await served.publishNewVersion(page)
  await expect(updateToast(page)).toContainText('A new version of Invoicer is ready.')
  await expect(updateToast(other)).toContainText('A new version of Invoicer is ready.')

  // Updating in one tab tells the other, which keeps running until asked.
  await Promise.all([
    page.waitForEvent('load'),
    updateToast(page).getByRole('button', { name: 'Update now' }).click(),
  ])
  await expect(updateToast(other)).toContainText('Invoicer was updated in another tab.')
  expect(
    await other.evaluate(() => (window as Window & { notReloaded?: boolean }).notReloaded),
  ).toBe(true)

  await Promise.all([
    other.waitForEvent('load'),
    updateToast(other).getByRole('button', { name: 'Reload' }).click(),
  ])
  await expect(sheet(other)).toBeVisible()
  await expect(updateToast(other)).toHaveCount(0)
})
