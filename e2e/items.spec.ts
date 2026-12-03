import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { buildPdfFile, openWith, savePdfFile } from './helpers'

// Saved items (PLAN.md §4.13): the lines of an invoice are remembered when a PDF is
// saved, Add saved item beside Add line adds one as a line, an item can be removed with
// an undo, a long list can be searched, and the list travels in the backup.

const sheet = (page: Page) => page.getByTestId('sheet')
const addSaved = (page: Page) => sheet(page).getByRole('button', { name: 'Add saved item' })
const list = (page: Page) => page.getByRole('dialog', { name: 'Add saved item' })
const entry = (page: Page, name: string) =>
  list(page).getByRole('button', { name: new RegExp(`^${name}`) })

async function savePdf(page: Page, isMobile: boolean) {
  await buildPdfFile(page, isMobile)
  await savePdfFile(page, isMobile)
  await page.keyboard.press('Escape')
}

async function menu(page: Page, item: string) {
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

async function newInvoice(page: Page, isMobile: boolean) {
  if (isMobile) await menu(page, 'New invoice')
  else await page.getByRole('banner').getByRole('button', { name: 'New', exact: true }).click()
  await page.getByRole('button', { name: 'Start new invoice' }).click()
  await expect(sheet(page).getByLabel('Description, line 1')).toHaveValue('')
}

test('lines are saved with the PDF, added to the next invoice, and removed', async ({
  page,
  isMobile,
}) => {
  await openWith(page)
  await expect(addSaved(page)).toHaveCount(0)
  await savePdf(page, isMobile)
  await expect(addSaved(page)).toBeVisible()
  await page.reload()
  await expect(addSaved(page)).toBeVisible()

  // The empty first line of a new invoice is filled in, and focus goes to its quantity.
  await newInvoice(page, isMobile)
  await addSaved(page).click()
  await expect(entry(page, 'Service item 1')).toContainText('MVR 125.00')
  await entry(page, 'Service item 1').click()
  await expect(list(page)).toHaveCount(0)
  await expect(sheet(page).getByLabel('Description, line 1')).toHaveValue('Service item 1')
  await expect(sheet(page).getByLabel('Unit price, line 1')).toHaveValue('125.00')
  await expect(sheet(page).getByLabel('Quantity, line 1')).toBeFocused()

  // The next one is added as a new line.
  await addSaved(page).click()
  await entry(page, 'Service item 3').click()
  await expect(sheet(page).getByLabel('Description, line 2')).toHaveValue('Service item 3')
  await expect(sheet(page).getByLabel('Quantity, line 2')).toBeFocused()

  // Removing one shows Undo in its place until the list closes.
  await addSaved(page).click()
  await list(page).getByRole('button', { name: 'Remove Service item 2' }).click()
  await expect(list(page)).toContainText('Service item 2 removed')
  await expect(list(page).getByRole('button', { name: 'Undo' })).toBeFocused()
  await list(page).getByRole('button', { name: 'Undo' }).click()
  await expect(entry(page, 'Service item 2')).toBeVisible()
  await list(page).getByRole('button', { name: 'Remove Service item 2' }).click()
  await expect(list(page)).toContainText('Service item 2 removed')
  await page.keyboard.press('Escape')
  await page.reload()
  await addSaved(page).click()
  await expect(entry(page, 'Service item 1')).toBeVisible()
  await expect(entry(page, 'Service item 2')).toHaveCount(0)
})

test('a long list can be searched', async ({ page, isMobile }) => {
  await openWith(page, { lines: 8 })
  await savePdf(page, isMobile)
  await addSaved(page).click()
  const search = list(page).getByRole('searchbox', { name: 'Search saved items' })
  await search.fill('item 8')
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await expect(entry(page, 'Service item 8')).toBeVisible()
  await search.fill('atlas')
  await expect(list(page)).toContainText('Nothing matches “atlas”.')
})

test('the saved items travel in the backup', async ({ page, isMobile }, testInfo) => {
  await openWith(page, { lines: 1 })
  await savePdf(page, isMobile)
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')

  const download = page.waitForEvent('download')
  await menu(page, 'Download backup')
  const file = testInfo.outputPath('backup.json')
  await (await download).saveAs(file)
  const backup = JSON.parse(await readFile(file, 'utf8')) as { items: { description: string }[] }
  expect(backup.items.map((item) => item.description)).toEqual(['Service item 1'])

  await addSaved(page).click()
  await list(page).getByRole('button', { name: 'Remove Service item 1' }).click()
  await page.keyboard.press('Escape')
  await expect(addSaved(page)).toHaveCount(0)

  const picker = page.waitForEvent('filechooser')
  await menu(page, 'Import backup')
  await (await picker).setFiles(file)
  await page
    .getByRole('dialog', { name: 'Replace this invoice?' })
    .getByRole('button', { name: 'Import backup' })
    .click()
  await expect(addSaved(page)).toBeVisible()
  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(addSaved(page)).toHaveCount(0)
})
