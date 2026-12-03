import { expect, test, type Page } from '@playwright/test'
import { openWith } from './helpers'

// The sheet editor (Phase 3): an invoice typed in on the sheet, at phone size first,
// survives a reload. Runs in the phone and desktop projects.

const sheet = (page: Page) => page.getByTestId('sheet')
// Scoped to the editing sheet: the page also holds the paged copies used for export.
const totals = (page: Page) => sheet(page).getByTestId('totals')
const totalRow = (page: Page, key: string) => totals(page).locator(`[data-row="${key}"] dd`)

async function open(page: Page) {
  await page.goto('./')
  await expect(sheet(page)).toBeVisible()
}

async function waitForSave(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
}

/**
 * Opens the settings: on a phone, the bottom sheet from the top bar's Settings button;
 * on a computer, the side panel.
 */
async function openSettings(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByRole('banner').getByRole('button', { name: 'Settings' }).click()
    return page.getByRole('dialog', { name: 'Settings' })
  }
  return page.getByRole('complementary', { name: 'Settings' })
}

test('a complete invoice is typed in on the sheet and survives a reload', async ({
  page,
  isMobile,
}) => {
  await open(page)

  await page.getByLabel('Invoice no.').fill('INV-0042')
  await page.getByLabel('Invoice date').fill('2026-12-10')
  await page.getByLabel('Payment terms').selectOption('net15')
  await expect(sheet(page).getByText('25 Dec 2026')).toBeVisible()
  await page.getByLabel('Reference').fill('PO-118')

  await page.getByLabel('Your business name').fill('Reef Studio Pvt Ltd')
  await page.getByLabel('Your address').fill('M. Example House\nMalé')
  await page.getByLabel('Your TIN').fill('1000001GST501')
  await page.getByLabel('Your email').fill('hello@example.com')
  await page.getByLabel('Your phone').fill('+960 300 0000')
  await page.getByLabel('Client name').fill('Acme Pvt Ltd')
  await page.getByLabel('Client address').fill('H. Sample Building\nMalé')
  await page.getByLabel('Client TIN').fill('1000002GST501')

  await page.getByLabel('Description, line 1').fill('Website design')
  await page.getByLabel('Details, line 1').fill('Five pages')
  await page.getByLabel('Quantity, line 1').fill('2')
  await page.getByLabel('Unit price, line 1').fill('1500')
  await page.getByLabel('Unit price, line 1').blur()
  await expect(page.getByLabel('Unit price, line 1')).toHaveValue('1,500.00')

  await page.getByRole('button', { name: 'Add line' }).click()
  await expect(page.getByLabel('Description, line 2')).toBeFocused()
  await page.keyboard.type('Export packaging')
  await page.getByLabel('Unit price, line 2').fill('1,200.5')
  await page.getByLabel('GST, line 2').selectOption('zeroRated')

  await page.getByLabel('Notes').fill('Thank you for your business.')
  await page.getByLabel('Payment details').fill('BML 7730000000000')

  // 3,000.00 + 1,200.50; GST 8% on the standard 3,000.00 only.
  await expect(totalRow(page, 'subtotal')).toHaveText('4,200.50')
  await expect(totalRow(page, 'zeroRated')).toHaveText('1,200.50')
  await expect(totalRow(page, 'gst')).toHaveText('240.00')
  await expect(totalRow(page, 'total')).toHaveText('4,440.50')

  await page.screenshot({ path: test.info().outputPath('filled.png'), fullPage: true })
  await waitForSave(page)
  await page.reload()
  await expect(sheet(page)).toBeVisible()

  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0042')
  await expect(sheet(page).getByText('10 Dec 2026')).toBeVisible()
  await expect(page.getByLabel('Payment terms')).toHaveValue('net15')
  await expect(page.getByLabel('Your business name')).toHaveValue('Reef Studio Pvt Ltd')
  await expect(page.getByLabel('Your address')).toHaveValue('M. Example House\nMalé')
  await expect(page.getByLabel('Client TIN')).toHaveValue('1000002GST501')
  await expect(page.getByLabel('Description, line 2')).toHaveValue('Export packaging')
  await expect(page.getByLabel('Unit price, line 2')).toHaveValue('1,200.50')
  await expect(page.getByLabel('GST, line 2')).toHaveValue('zeroRated')
  await expect(page.getByLabel('Notes')).toHaveValue('Thank you for your business.')
  await expect(totalRow(page, 'total')).toHaveText('4,440.50')

  if (isMobile) {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  }
})

test('currency and GST settings change the totals and are kept', async ({ page, isMobile }) => {
  await open(page)
  await page.getByLabel('Unit price, line 1').fill('1000')

  const settings = await openSettings(page, isMobile)
  await settings.getByRole('radio', { name: 'USD' }).click()
  await expect(totalRow(page, 'total')).toHaveText('1,080.00')
  await expect(totals(page).locator('[data-row="total"] dt')).toHaveText('Total (USD)')

  await settings.getByRole('radio', { name: /17% Tourism/ }).click()
  await expect(totalRow(page, 'gst')).toHaveText('170.00')

  await settings.getByRole('radio', { name: /Custom rate/ }).click()
  await settings.getByLabel('Rate').fill('12.5')
  await expect(totals(page).locator('[data-row="gst"] dt')).toHaveText('GST 12.5%')
  await expect(totalRow(page, 'gst')).toHaveText('125.00')

  await settings.getByRole('radio', { name: /No GST/ }).click()
  await expect(totals(page).locator('[data-row="gst"]')).toHaveCount(0)
  await expect(page.getByLabel('Document title')).toHaveValue('INVOICE')
  await expect(page.getByLabel('GST, line 1')).toHaveCount(0)

  if (isMobile) {
    await page.keyboard.press('Escape')
    await expect(settings).toBeHidden()
  }
  await waitForSave(page)
  await page.reload()
  await expect(totalRow(page, 'total')).toHaveText('1,000.00')
  await expect(page.getByLabel('Document title')).toHaveValue('INVOICE')
})

test('a deleted line can be brought back with Undo', async ({ page }) => {
  await open(page)
  await page.getByLabel('Description, line 1').fill('Keep me')
  await page.getByRole('button', { name: 'Add line' }).click()
  await page.keyboard.type('Delete me')

  await page.getByRole('button', { name: 'Actions, line 2' }).click()
  await page.getByRole('menuitem', { name: 'Delete line' }).click()
  await expect(page.getByLabel('Description, line 2')).toHaveCount(0)

  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByLabel('Description, line 2')).toHaveValue('Delete me')
  await expect(page.getByTestId('toast')).toHaveCount(0)
})

test('Enter in the last line adds a new line', async ({ page }) => {
  await open(page)
  await page.getByLabel('Description, line 1').fill('First')
  await page.getByLabel('Description, line 1').press('Enter')
  await expect(page.getByLabel('Description, line 2')).toBeFocused()
})

test('a price that is not a number is explained, not silently dropped', async ({ page }) => {
  await open(page)
  const price = page.getByLabel('Unit price, line 1')
  await price.fill('12a')
  await price.blur()
  await expect(price).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Enter a number, like 1,200.50')).toBeVisible()
  await expect(price).toHaveValue('12a')

  await price.fill('12')
  await expect(price).not.toHaveAttribute('aria-invalid', 'true')
  await expect(totalRow(page, 'subtotal')).toHaveText('12.00')
})

test.describe('on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'Phone-only checks')

  test('fields are comfortable to tap and type in', async ({ page }) => {
    await open(page)
    const problems = await page.evaluate(() => {
      const found: string[] = []
      const controls = document.querySelectorAll<HTMLElement>(
        'button, input, select, textarea, [role="radio"]',
      )
      for (const el of controls) {
        const box = el.getBoundingClientRect()
        if (box.width === 0) continue
        const name = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName
        if (box.height < 44) found.push(`${name}: ${Math.round(box.height)} px tall`)
        if (el.matches('input, select, textarea')) {
          const size = parseFloat(getComputedStyle(el).fontSize)
          if (size < 16) found.push(`${name}: text ${size} px`)
        }
      }
      return found
    })
    expect(problems).toEqual([])
  })

  test('the bottom bar steps aside while the keyboard is up', async ({ page }) => {
    await open(page)
    const bar = page.getByTestId('bottom-bar')
    const full = page.viewportSize() ?? { width: 412, height: 839 }
    const keyboardUp = { width: full.width, height: full.height - 320 }

    // Chrome on Android shrinks the page for the keyboard (resizes-content).
    await page.getByLabel('Client name').focus()
    await page.setViewportSize(keyboardUp)
    await expect(bar).toBeHidden()
    await expect(page.getByLabel('Client name')).toBeInViewport()

    // Back closes the keyboard but leaves focus in the field: the bar returns.
    await page.setViewportSize(full)
    await expect(page.getByLabel('Client name')).toBeFocused()
    await expect(bar).toBeVisible()
  })

  test('settings can be swiped away', async ({ page }) => {
    await open(page)
    const settings = await openSettings(page, true)
    await expect(settings).toBeVisible()
    // Measure the handle once the sheet has finished sliding up.
    await page.waitForFunction(() => document.getAnimations().length === 0)
    const handle = page.getByTestId('sheet-handle')
    const box = await handle.boundingBox()
    if (!box) throw new Error('No handle')
    await page.mouse.move(box.x + 20, box.y + 10)
    await page.mouse.down()
    await page.mouse.move(box.x + 20, box.y + 200, { steps: 8 })
    await page.mouse.up()
    await expect(settings).toBeHidden()
  })
})

test('the settings end with who answers for an invoice, which is never on the sheet', async ({
  page,
  isMobile,
}) => {
  await openWith(page)
  const settings = await openSettings(page, isMobile)
  const about = settings.getByTestId('about')
  await about.scrollIntoViewIfNeeded()
  await expect(about).toContainText('You are responsible for what your invoices say')
  await expect(about).toContainText('accept no responsibility for invoices that are false')
  await expect(page.getByTestId('sheet')).not.toContainText('responsible')
  // Nor in the pages the PDF and print view are made from.
  const inPages = await page.evaluate(() =>
    [...document.querySelectorAll('[data-paged]')].some((pages) =>
      pages.textContent?.includes('responsible'),
    ),
  )
  expect(inPages).toBe(false)
})

test('a notice above the invoice says who answers for it, and returns on every load', async ({
  page,
}) => {
  await openWith(page)
  const notice = page.getByRole('region', { name: 'Your responsibility' })
  await expect(notice).toContainText('You are responsible for what your invoices say')
  await notice.getByRole('button', { name: 'Dismiss' }).click()
  await expect(notice).toHaveCount(0)
  await expect(page.getByRole('main')).toBeFocused()
  await page.reload()
  await expect(notice).toBeVisible()
  await expect(page.getByTestId('sheet')).not.toContainText('responsible')
})
