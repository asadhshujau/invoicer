import { expect, test, type Page } from '@playwright/test'
import { buildPdfFile, openWith, printToPdf } from './helpers'

// Payments and the PAID stamp (Phase 6, PLAN.md §4.6). The seeded invoice is three
// lines of 125.00 × 1, 2 and 3 with GST 8%: a total of 810.00.
// Runs in the phone and desktop projects.

const sheet = (page: Page) => page.getByTestId('sheet')
const totalRow = (page: Page, key: string) =>
  sheet(page).getByTestId('totals').locator(`[data-row="${key}"] dd`)
const stamp = (page: Page) => sheet(page).getByTestId('paid-stamp')

/** The paid button: in the bottom bar on a phone, the toolbar on a computer. */
function paidButton(page: Page, isMobile: boolean) {
  const place = isMobile ? page.getByTestId('bottom-bar') : page.getByRole('banner')
  return place.getByTestId('paid-button')
}

async function recordPayment(page: Page, amount: string) {
  await sheet(page).getByRole('button', { name: 'Record payment' }).click()
  // The new payment's amount has focus.
  await page.keyboard.type(amount)
  await page.keyboard.press('Tab')
}

test('a partial payment reduces the balance due, and is kept', async ({ page }) => {
  await openWith(page, { lines: 3 })
  await expect(totalRow(page, 'total')).toHaveText('810.00')
  await expect(totalRow(page, 'balance')).toHaveCount(0)

  await recordPayment(page, '300')
  await expect(totalRow(page, 'paid')).toHaveText('300.00')
  await expect(totalRow(page, 'balance')).toHaveText('510.00')
  await expect(sheet(page).getByTestId('payment-status')).toHaveText('Partially paid')
  await expect(stamp(page)).toHaveCount(0)

  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
  await page.reload()
  await expect(totalRow(page, 'balance')).toHaveText('510.00')
})

test('Mark as paid settles the balance and stamps the sheet and both exports', async ({
  page,
  isMobile,
}) => {
  await openWith(page, { lines: 3, payments: [['2026-11-20', 30_000]] })
  await expect(totalRow(page, 'balance')).toHaveText('510.00')

  await paidButton(page, isMobile).click()
  await expect(totalRow(page, 'balance')).toHaveText('0.00')
  await expect(stamp(page)).toBeVisible()
  await expect(paidButton(page, isMobile)).toHaveText(/Paid/)

  // The PDF file: the pages being captured carry the stamp.
  await buildPdfFile(page, isMobile)
  await expect(page.locator('body > [inert] [data-page] [data-testid="paid-stamp"]')).toHaveCount(1)
  await page.keyboard.press('Escape')

  // The print view.
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('[data-print-root] [data-testid="paid-stamp"]')).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  expect((await printToPdf(page)).pages).toBe(1)
})

test('Mark as unpaid takes back the settling payment, and can be undone', async ({
  page,
  isMobile,
}) => {
  await openWith(page, { lines: 3, payments: [['2026-11-20', 30_000]] })
  await paidButton(page, isMobile).click()
  await expect(stamp(page)).toBeVisible()

  await paidButton(page, isMobile).click()
  await page.getByRole('menuitem', { name: 'Mark as unpaid' }).click()
  await expect(stamp(page)).toHaveCount(0)
  await expect(totalRow(page, 'balance')).toHaveText('510.00')
  await expect(page.locator('[data-print-root] [data-testid="paid-stamp"]')).toHaveCount(0)

  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(stamp(page)).toBeVisible()
  await expect(totalRow(page, 'balance')).toHaveText('0.00')
})

test('the stamp comes off when the invoice is changed so money is owed again', async ({ page }) => {
  await openWith(page, { lines: 3, payments: [['2026-11-20', 81_000]] })
  await expect(stamp(page)).toBeVisible()
  await expect(stamp(page)).toContainText('20 Nov 2026')

  await sheet(page).getByLabel('Unit price, line 1').fill('200')
  await sheet(page).getByLabel('Unit price, line 1').blur()
  await expect(stamp(page)).toHaveCount(0)
  await expect(totalRow(page, 'balance')).toHaveText('81.00')
  await expect(page.locator('[data-print-root] [data-testid="paid-stamp"]')).toHaveCount(0)
})

test('a payment larger than what is owed is flagged beside it', async ({ page }) => {
  await openWith(page, { lines: 3, payments: [['2026-11-20', 30_000]] })
  await recordPayment(page, '600')
  await expect(sheet(page).getByText('More than the 510.00 still owed.')).toBeVisible()
  // Still paid, with the balance at zero rather than below it.
  await expect(totalRow(page, 'balance')).toHaveText('0.00')
  await expect(stamp(page)).toBeVisible()
})

test('a deleted payment can be brought back with Undo', async ({ page }) => {
  await openWith(page, { lines: 3, payments: [['2026-11-20', 30_000]] })
  await sheet(page).getByRole('button', { name: 'Delete payment 1' }).click()
  await expect(totalRow(page, 'balance')).toHaveCount(0)
  await page.getByTestId('toast').getByRole('button', { name: 'Undo' }).click()
  await expect(totalRow(page, 'balance')).toHaveText('510.00')
})

test('a blank invoice cannot be marked paid', async ({ page, isMobile }) => {
  await page.goto('./')
  await expect(sheet(page)).toBeVisible()
  await expect(paidButton(page, isMobile)).toBeDisabled()
})
