import { expect, test } from '@playwright/test'
import { buildPdfFile, openWith } from './helpers'

// Empty states (Phase 9): a blank invoice can still be previewed and saved, as any
// invoice can, and both say why the page is nearly empty and where to fill it in.

test('a blank invoice says so in Preview and Save PDF, without blocking', async ({
  page,
  isMobile,
}) => {
  await page.goto('./')
  await expect(page.getByTestId('sheet')).toBeVisible()

  if (isMobile) {
    await page.getByTestId('bottom-bar').getByRole('radio', { name: 'Preview' }).click()
    const note = page.getByTestId('preview').getByTestId('blank-note')
    await expect(note).toContainText('Nothing is filled in yet')
    await note.getByRole('button', { name: 'Edit' }).click()
    await expect(page.getByTestId('sheet')).toBeVisible()
  }

  await buildPdfFile(page, isMobile)
  const sheet = page.getByTestId('export-sheet')
  await expect(sheet.getByTestId('blank-note')).toBeVisible()
  await expect(
    sheet.getByRole('button', { name: isMobile ? 'Save to phone' : 'Download', exact: true }),
  ).toBeEnabled()
})

test('an invoice with anything filled in has no such note', async ({ page, isMobile }) => {
  await openWith(page)
  if (isMobile) {
    await page.getByTestId('bottom-bar').getByRole('radio', { name: 'Preview' }).click()
    await expect(page.getByTestId('preview')).toBeVisible()
  }
  await buildPdfFile(page, isMobile)
  await expect(page.getByTestId('blank-note')).toHaveCount(0)
})
