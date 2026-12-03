import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { buildPdfFile, openWith, savePdfFile } from './helpers'

// Saved clients (PLAN.md §4.12): a client is remembered when a PDF is saved or printed,
// Choose client beside Bill to fills one in, a client can be removed with an undo, and
// the list survives a reload and travels in the backup. Phone first, then desktop.

const sheet = (page: Page) => page.getByTestId('sheet')
const chooseButton = (page: Page) => sheet(page).getByRole('button', { name: 'Choose client' })
const list = (page: Page) => page.getByRole('dialog', { name: 'Choose client' })

async function waitForSave(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
}

async function savePdf(page: Page, isMobile: boolean) {
  await buildPdfFile(page, isMobile)
  await savePdfFile(page, isMobile)
  await page.keyboard.press('Escape')
}

async function menu(page: Page, item: string) {
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

async function newInvoiceWithoutClient(page: Page, isMobile: boolean) {
  if (isMobile) await menu(page, 'New invoice')
  else await page.getByRole('banner').getByRole('button', { name: 'New', exact: true }).click()
  await page.getByRole('button', { name: 'Start new invoice' }).click()
  await expect(sheet(page).getByLabel('Client name')).toHaveValue('')
}

test('a client is saved with the PDF, chosen for the next invoice, and removed', async ({
  page,
  isMobile,
}) => {
  await openWith(page)
  // Nothing saved yet, so nothing to choose.
  await expect(chooseButton(page)).toHaveCount(0)

  await savePdf(page, isMobile)
  await expect(chooseButton(page)).toBeVisible()
  await page.reload()
  await expect(chooseButton(page)).toBeVisible()

  // A new invoice: choosing the client fills in all of Bill to.
  await newInvoiceWithoutClient(page, isMobile)
  await chooseButton(page).click()
  const acme = list(page).getByRole('button', { name: /^Acme Pvt Ltd/ })
  await expect(acme).toContainText('H. Sunrise')
  await acme.click()
  await expect(list(page)).toHaveCount(0)
  await expect(sheet(page).getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  await expect(sheet(page).getByLabel('Client address')).toHaveValue('H. Sunrise\nMalé')
  // Bill to was empty, so there is nothing to undo (the toast is still New's).
  await expect(page.getByTestId('toast')).not.toContainText('Bill to changed')

  // Replacing another client can be undone.
  await sheet(page).getByLabel('Client name').fill('Corner shop')
  await chooseButton(page).click()
  await list(page)
    .getByRole('button', { name: /^Acme Pvt Ltd/ })
    .click()
  await expect(sheet(page).getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  await expect(page.getByTestId('toast')).toContainText('Bill to changed to Acme Pvt Ltd')
  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(sheet(page).getByLabel('Client name')).toHaveValue('Corner shop')
  await expect(sheet(page).getByLabel('Client address')).toHaveValue('H. Sunrise\nMalé')

  // Removing one shows Undo in its place until the list closes.
  await chooseButton(page).click()
  await list(page).getByRole('button', { name: 'Remove Acme Pvt Ltd' }).click()
  await expect(list(page)).toContainText('Acme Pvt Ltd removed')
  await expect(list(page).getByRole('button', { name: 'Undo' })).toBeFocused()
  await list(page).getByRole('button', { name: 'Undo' }).click()
  await expect(
    list(page)
      .getByRole('button', { name: /^Acme Pvt Ltd/ })
      .first(),
  ).toBeVisible()
  await list(page).getByRole('button', { name: 'Remove Acme Pvt Ltd' }).click()
  await page.keyboard.press('Escape')
  await expect(chooseButton(page)).toHaveCount(0)
  await expect(sheet(page).getByLabel('Client name')).toBeFocused()

  await page.reload()
  await expect(sheet(page).getByLabel('Client name')).toBeVisible()
  await expect(chooseButton(page)).toHaveCount(0)
})

test('the saved clients travel in the backup', async ({ page, isMobile }, testInfo) => {
  await openWith(page)
  await savePdf(page, isMobile)
  await waitForSave(page)

  const download = page.waitForEvent('download')
  await menu(page, 'Download backup')
  const file = testInfo.outputPath('backup.json')
  await (await download).saveAs(file)
  const backup = JSON.parse(await readFile(file, 'utf8')) as { clients: { name: string }[] }
  expect(backup.clients.map((client) => client.name)).toEqual(['Acme Pvt Ltd'])

  // Remove it, then import the backup: it comes back, and the undo takes it away again.
  await chooseButton(page).click()
  await list(page).getByRole('button', { name: 'Remove Acme Pvt Ltd' }).click()
  await page.keyboard.press('Escape')
  await expect(chooseButton(page)).toHaveCount(0)

  const picker = page.waitForEvent('filechooser')
  await menu(page, 'Import backup')
  await (await picker).setFiles(file)
  await page
    .getByRole('dialog', { name: 'Replace this invoice?' })
    .getByRole('button', { name: 'Import backup' })
    .click()
  await expect(chooseButton(page)).toBeVisible()
  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(chooseButton(page)).toHaveCount(0)
})

test.describe('on a computer', () => {
  test.skip(({ isMobile }) => isMobile, 'Computer-only checks')

  test('opening the print view saves the client too', async ({ page }) => {
    await page.addInitScript(() => {
      // The real print view would block the test; this one opens and closes at once.
      window.print = () => {
        window.dispatchEvent(new Event('beforeprint'))
        window.dispatchEvent(new Event('afterprint'))
      }
    })
    await openWith(page)
    await page.getByRole('button', { name: 'Export PDF' }).click()
    await page
      .getByRole('dialog', { name: 'Save as PDF' })
      .getByRole('button', { name: 'Open print window' })
      .click()
    await expect(chooseButton(page)).toBeVisible()
  })
})
