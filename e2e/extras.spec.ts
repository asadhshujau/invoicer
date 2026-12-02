import { readFile, writeFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { openWith } from './helpers'

// Phase 8 (PLAN.md §7): the settings, templates and accent colour, dark mode, the
// signature, backup and the example invoice, each end to end, on a phone first.

/** White paper, as the browser reports the sheet's paper token. */
const PAPER = 'oklch(1 0 0)'

const sheet = (page: Page) => page.getByTestId('sheet')
const printed = (page: Page) => page.locator('[data-print-root]')

async function waitForSave(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
}

/** The settings: the bottom sheet on a phone, the side panel on a computer. */
async function settings(page: Page, isMobile: boolean): Promise<Locator> {
  if (!isMobile) return page.locator('aside')
  await page.getByRole('button', { name: 'Settings' }).click()
  return page.getByRole('dialog', { name: 'Settings' })
}

async function closeSettings(page: Page, isMobile: boolean) {
  if (!isMobile) return
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0)
}

async function menu(page: Page, item: string) {
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

const SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#0f6e66"/></svg>',
)

test('discount, service charge, a charge without GST and the MVR equivalent reach the page', async ({
  page,
  isMobile,
}) => {
  // Three lines: 125 + 250 + 375 = 750.00
  await openWith(page)
  const panel = await settings(page, isMobile)
  await panel.getByRole('radio', { name: 'USD' }).click()
  await panel.getByRole('switch', { name: 'Show MVR equivalent' }).click()
  await panel.getByLabel('Exchange rate').fill('15.42')
  await panel.getByRole('switch', { name: 'Discount' }).click()
  await panel.getByLabel('Discount percentage').fill('10')
  await panel.getByRole('switch', { name: 'Service charge', exact: true }).click()
  await panel.getByRole('switch', { name: 'Charge GST on service charge' }).click()
  await panel.getByRole('button', { name: 'Add charge' }).click()
  await panel.getByLabel('Charge 1 name').fill('Green tax')
  await panel.getByLabel('Charge 1 amount').fill('6')
  await closeSettings(page, isMobile)
  await waitForSave(page)

  // 750 − 75 = 675; service charge 67.50; GST 8% of 675 = 54; + 6 = 802.50 USD.
  const expected = [
    ['Subtotal', '750.00'],
    ['Discount 10%', '−75.00'],
    ['Service charge 10%', '67.50'],
    ['GST 8%', '54.00'],
    ['Green tax', '6.00'],
    ['Total (USD)', '802.50'],
  ]
  await page.reload()
  const rows = sheet(page).getByTestId('totals').locator('[data-row]')
  await expect(rows).toHaveText(expected.map(([label, amount]) => `${label}${amount}`))
  // 802.50 × 15.42 = 12,374.55 MVR; GST 54 × 15.42 = 832.68 MVR.
  await expect(sheet(page).getByTestId('equivalent')).toContainText('1 USD = 15.42 MVR')
  await expect(sheet(page).getByTestId('equivalent')).toContainText('832.68')
  await expect(sheet(page).getByTestId('equivalent')).toContainText('12,374.55')

  await page.emulateMedia({ media: 'print' })
  await expect(printed(page).getByTestId('totals').locator('[data-row]')).toHaveText(
    expected.map(([label, amount]) => `${label}${amount}`),
  )
  await expect(printed(page).getByTestId('equivalent')).toContainText('12,374.55')
})

test('the GST checklist goes to a field that is not filled in', async ({ page, isMobile }) => {
  await openWith(page)
  await sheet(page).getByLabel('Your TIN').fill('')
  const panel = await settings(page, isMobile)
  const checklist = panel.getByTestId('gst-checklist')
  await expect(checklist).toContainText('7 of 8')
  await checklist.getByRole('button', { name: /^Your TIN/ }).click()
  if (isMobile) await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0)
  await expect(sheet(page).getByLabel('Your TIN')).toBeFocused()
})

test('template, colour and dark mode change the chrome and the page, never the paper', async ({
  page,
  isMobile,
}) => {
  await openWith(page)
  const panel = await settings(page, isMobile)
  await panel.getByRole('radio', { name: 'Modern' }).click()
  await panel.getByRole('radio', { name: 'Teal' }).click()
  await closeSettings(page, isMobile)
  await page.getByRole('button', { name: isMobile ? 'More actions' : 'Theme' }).click()
  await page.getByRole('menuitemradio', { name: 'Dark' }).click()
  await waitForSave(page)
  await page.reload()

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const article = sheet(page).locator('article')
  await expect(article).toHaveAttribute('data-template', 'modern')
  await expect(article).toHaveCSS('background-color', PAPER)
  await expect(page.locator('body')).not.toHaveCSS('background-color', PAPER)
  // The accent colour reaches the page's column headings and total band.
  await page.emulateMedia({ media: 'print' })
  const head = printed(page).locator('[data-items-head]').first()
  await expect(head).toHaveCSS('background-color', 'rgb(15, 110, 102)')
  await expect(printed(page).locator('article').first()).toHaveCSS('background-color', PAPER)
})

async function drawSignature(page: Page) {
  const canvas = page.getByTestId('signature-canvas')
  const box = await canvas.boundingBox()
  if (!box) throw new Error('No signature pad')
  const at = (x: number, y: number) => [box.x + box.width * x, box.y + box.height * y] as const
  await page.mouse.move(...at(0.2, 0.6))
  await page.mouse.down()
  for (const [x, y] of [
    [0.35, 0.3],
    [0.5, 0.7],
    [0.65, 0.35],
    [0.8, 0.6],
  ] as const) {
    await page.mouse.move(...at(x, y), { steps: 5 })
  }
  await page.mouse.up()
  await page.getByRole('button', { name: 'Use signature' }).click()
}

test('a drawn signature with a name is kept, printed, and removed with undo', async ({ page }) => {
  await openWith(page)
  await sheet(page).getByRole('button', { name: 'Add signature' }).click()
  await page.getByRole('menuitem', { name: 'Draw signature' }).click()
  await drawSignature(page)
  await expect(sheet(page).getByTestId('signature-image')).toBeVisible()
  await sheet(page).getByLabel('Name under the signature').fill('A. Manager')
  await waitForSave(page)

  await page.reload()
  await expect(sheet(page).getByTestId('signature-image')).toBeVisible()
  await expect(sheet(page).getByLabel('Name under the signature')).toHaveValue('A. Manager')
  await page.emulateMedia({ media: 'print' })
  await expect(printed(page).getByRole('img', { name: 'Signature' })).toBeVisible()
  await expect(printed(page).getByTestId('signature')).toContainText('A. Manager')
  await expect(printed(page).getByTestId('signature').getByRole('button')).toHaveCount(0)
  await page.emulateMedia({ media: 'screen' })

  const block = sheet(page).getByTestId('signature')
  await block.getByRole('button', { name: 'Remove' }).click()
  await expect(block.getByTestId('signature-image')).toHaveCount(0)
  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(block.getByTestId('signature-image')).toBeVisible()
  await expect(block.getByLabel('Name under the signature')).toHaveValue('A. Manager')
})

test('a backup round-trips the invoice with its logo and signature', async ({
  page,
  isMobile,
}, testInfo) => {
  await openWith(page)
  const chooser = page.waitForEvent('filechooser')
  await sheet(page).getByRole('button', { name: 'Add logo' }).click()
  await (await chooser).setFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: SVG })
  await sheet(page).getByRole('button', { name: 'Add signature' }).click()
  await page.getByRole('menuitem', { name: 'Draw signature' }).click()
  await drawSignature(page)
  await expect(sheet(page).getByTestId('signature-image')).toBeVisible()
  await waitForSave(page)

  const download = page.waitForEvent('download')
  await menu(page, 'Download backup')
  const file = testInfo.outputPath('backup.json')
  await (await download).saveAs(file)
  expect((await download).suggestedFilename()).toBe(
    // The app dates the backup by the device's own calendar, as the browser here does.
    `Invoicer backup INV-0007 ${await page.evaluate(() => new Date().toLocaleDateString('sv'))}.json`,
  )
  const backup = JSON.parse(await readFile(file, 'utf8')) as { assets: unknown[] }
  expect(backup.assets).toHaveLength(2)

  // Start again with nothing kept, then bring the backup back.
  if (isMobile) await menu(page, 'New invoice')
  else await page.getByRole('button', { name: 'New', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Keep my business details' }).uncheck()
  await page.getByRole('button', { name: 'Start new invoice' }).click()
  await expect(sheet(page).getByLabel('Client name')).toHaveValue('')

  const picker = page.waitForEvent('filechooser')
  await menu(page, 'Import backup')
  await (await picker).setFiles(file)
  const confirm = page.getByRole('dialog', { name: 'Replace this invoice?' })
  await expect(confirm).toContainText('INV-0007 for Acme Pvt Ltd')
  await confirm.getByRole('button', { name: 'Import backup' }).click()
  await expect(page.getByTestId('toast')).toContainText('Backup imported')

  await expect(sheet(page).getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  await expect(sheet(page).getByTestId('logo-image')).toBeVisible()
  await expect(sheet(page).getByTestId('signature-image')).toBeVisible()
  await waitForSave(page)
  await page.reload()
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0007')
  await expect(sheet(page).getByTestId('logo-image')).toBeVisible()
  await expect(sheet(page).getByTestId('signature-image')).toBeVisible()
})

test('a file that is not a backup is refused in plain words', async ({ page }, testInfo) => {
  await openWith(page)
  const file = testInfo.outputPath('notes.json')
  await writeFile(file, '{"hello":"world"}')
  const picker = page.waitForEvent('filechooser')
  await menu(page, 'Import backup')
  await (await picker).setFiles(file)
  await expect(page.getByRole('dialog', { name: 'Can’t import that file' })).toContainText(
    'isn’t an Invoicer backup',
  )
  await page.getByRole('button', { name: 'OK' }).click()
  await expect(sheet(page).getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
})

test('Load example fills the sheet and can be undone', async ({ page }) => {
  await openWith(page)
  await menu(page, 'Load example')
  await expect(sheet(page).getByLabel('Your business name')).toHaveValue('Coral Lane Design Studio')
  await expect(sheet(page).getByLabel('Invoice no.')).toHaveValue('INV-0007')
  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(sheet(page).getByLabel('Your business name')).toHaveValue(
    'Coral Reef Studio Pvt Ltd',
  )
})
