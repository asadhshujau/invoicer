import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { openWith } from './helpers'

// The invoice list (PLAN.md §4.14): every invoice is kept; Invoices in the top bar opens
// the list, where one is opened, duplicated or deleted with an undo; New numbers past the
// newest; and the backup holds them all. Phone first, then desktop.

const sheet = (page: Page) => page.getByTestId('sheet')
const list = (page: Page) => page.getByRole('dialog', { name: 'Invoices' })
const row = (page: Page, number: string) =>
  list(page).getByRole('button', { name: new RegExp(`^${number}`) })

async function openList(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Invoices' }).click()
  await expect(list(page)).toBeVisible()
}

async function rowAction(page: Page, number: string, action: 'Duplicate' | 'Delete') {
  await list(page)
    .getByRole('button', { name: `Actions, ${number}` })
    .click()
  await page.getByRole('menuitem', { name: action }).click()
}

async function waitForSave(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
}

async function menu(page: Page, item: string) {
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

/** INV-0007 for Acme (stored), then New: INV-0008 for Book Corner, open. */
async function twoInvoices(page: Page, isMobile: boolean) {
  await openWith(page)
  if (isMobile) await menu(page, 'New invoice')
  else await page.getByRole('banner').getByRole('button', { name: 'New', exact: true }).click()
  await page.getByRole('button', { name: 'Start new invoice' }).click()
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await sheet(page).getByLabel('Client name').fill('Book Corner')
  await waitForSave(page)
}

test('every invoice is kept, and one is opened from the list', async ({ page, isMobile }) => {
  await twoInvoices(page, isMobile)
  await openList(page)
  await expect(row(page, 'INV-0008')).toContainText('Book Corner')
  await expect(row(page, 'INV-0008')).toHaveAttribute('aria-current', 'true')
  await expect(row(page, 'INV-0007')).toContainText('Acme Pvt Ltd')
  await expect(row(page, 'INV-0007')).toContainText('MVR')

  await row(page, 'INV-0007').click()
  await expect(list(page)).toHaveCount(0)
  await expect(sheet(page).getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  await expect(sheet(page).getByLabel('Description, line 1')).toHaveValue('Service item 1')

  // The invoice opened last is the one the app opens to.
  await page.reload()
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0007')

  // New from an older invoice still numbers past the newest.
  if (isMobile) await menu(page, 'New invoice')
  else await page.getByRole('banner').getByRole('button', { name: 'New', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Start a new invoice?' })).toContainText(
    'numbered INV-0009',
  )
})

test('an invoice is duplicated, and the copy can be undone', async ({ page, isMobile }) => {
  await twoInvoices(page, isMobile)
  await openList(page)
  await rowAction(page, 'INV-0007', 'Duplicate')
  await expect(list(page)).toHaveCount(0)
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0009')
  await expect(sheet(page).getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  await expect(sheet(page).getByLabel('Description, line 1')).toHaveValue('Service item 1')
  await expect(page.getByTestId('toast')).toContainText('Copied INV-0007 as INV-0009')

  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await waitForSave(page)
  await openList(page)
  await expect(row(page, 'INV-0009')).toHaveCount(0)
})

test('an invoice is deleted from the list, with Undo in its place', async ({ page, isMobile }) => {
  await twoInvoices(page, isMobile)
  await openList(page)
  await rowAction(page, 'INV-0007', 'Delete')
  await expect(list(page)).toContainText('INV-0007 deleted')
  await expect(list(page).getByRole('button', { name: 'Undo' })).toBeFocused()
  await list(page).getByRole('button', { name: 'Undo' }).click()
  await expect(row(page, 'INV-0007')).toBeVisible()

  // Deleting the open invoice opens the newest one left.
  await rowAction(page, 'INV-0008', 'Delete')
  await expect(list(page)).toContainText('INV-0008 deleted')
  await expect(row(page, 'INV-0007')).toHaveAttribute('aria-current', 'true')
  await page.keyboard.press('Escape')
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0007')
  await page.reload()
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0007')
  await openList(page)
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
})

test('the backup holds every invoice, and importing adds back the missing ones', async ({
  page,
  isMobile,
}, testInfo) => {
  await twoInvoices(page, isMobile)
  const download = page.waitForEvent('download')
  await menu(page, 'Download backup')
  const file = testInfo.outputPath('backup.json')
  await (await download).saveAs(file)
  const backup = JSON.parse(await readFile(file, 'utf8')) as {
    invoice: { number: string }
    invoices: { number: string }[]
  }
  expect(backup.invoice.number).toBe('INV-0008')
  expect(backup.invoices.map((invoice) => invoice.number)).toEqual(['INV-0007'])

  await openList(page)
  await rowAction(page, 'INV-0007', 'Delete')
  await expect(list(page)).toContainText('INV-0007 deleted')
  await page.keyboard.press('Escape')

  const picker = page.waitForEvent('filechooser')
  await menu(page, 'Import backup')
  await (await picker).setFiles(file)
  const confirm = page.getByRole('dialog', { name: 'Import this backup?' })
  await expect(confirm).toContainText('Adds 1 invoice that isn’t here yet (of 2 in the backup)')
  await confirm.getByRole('button', { name: 'Import backup' }).click()
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0007')
  await expect(page.getByTestId('toast')).toContainText('Backup imported: 1 invoice added')

  // The undo takes it away again and opens the invoice that was open.
  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await waitForSave(page)
  await openList(page)
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
})
