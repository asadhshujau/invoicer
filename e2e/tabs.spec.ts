import { expect, test, type Page } from '@playwright/test'
import { openWith } from './helpers'

// Two tabs open on the invoice (Phase 9, PLAN.md §4.11): a save in one is loaded in the
// other before it is edited again, so neither silently overwrites the other.

const sheet = (page: Page) => page.getByTestId('sheet')

async function waitForSave(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
}

async function secondTab(page: Page): Promise<Page> {
  const other = await page.context().newPage()
  await other.goto('./')
  await expect(sheet(other)).toBeVisible()
  return other
}

test('a change saved in one tab shows in the other, both ways', async ({ page }) => {
  await openWith(page)
  const other = await secondTab(page)

  await sheet(page).getByLabel('Description, line 1').fill('Typed in the first tab')
  await waitForSave(page)
  await other.bringToFront()
  await expect(sheet(other).getByLabel('Description, line 1')).toHaveValue('Typed in the first tab')
  await expect(other.getByTestId('toast')).toContainText('Updated with changes made in another tab')
  await expect(other.getByTestId('save-indicator')).toHaveText('Saved')

  await sheet(other).getByLabel('Notes').fill('Typed in the second tab')
  await waitForSave(other)
  await page.bringToFront()
  await expect(sheet(page).getByLabel('Notes')).toHaveValue('Typed in the second tab')
  await expect(sheet(page).getByLabel('Description, line 1')).toHaveValue('Typed in the first tab')

  // What both tabs agree on is what a fresh visit opens.
  await page.reload()
  await expect(sheet(page).getByLabel('Notes')).toHaveValue('Typed in the second tab')
})

test('a new invoice started in one tab is followed by the other', async ({ page, isMobile }) => {
  await openWith(page)
  const other = await secondTab(page)

  if (isMobile) {
    await page.getByRole('button', { name: 'More actions' }).click()
    await page.getByRole('menuitem', { name: 'New invoice' }).click()
  } else {
    await page.getByRole('banner').getByRole('button', { name: 'New', exact: true }).click()
  }
  await page.getByRole('button', { name: 'Start new invoice' }).click()
  await expect(page.getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await waitForSave(page)

  await other.bringToFront()
  await expect(other.getByLabel('Invoice no.')).toHaveValue('INV-0008')
  await expect(other.getByLabel('Client name')).toHaveValue('')
})
