import { expect, test, type Page } from '@playwright/test'
import { openWith } from './helpers'

// The cross-browser pass (Phase 9): the print view and the editor's essentials in each
// desktop engine: Chromium (Chrome, Edge), Firefox, and WebKit (Safari). Only Chromium
// can save a PDF in these tests, so here the printed layout itself is checked: what
// prints, at what size, broken where. Real print dialogs still need a check by hand.

const MM = 96 / 25.4

/** The pages as the print view lays them out. */
async function printedPages(page: Page) {
  await page.emulateMedia({ media: 'print' })
  const result = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-print-root]')
    const pages = [...document.querySelectorAll<HTMLElement>('[data-print-root] [data-page]')]
    const appShown = [
      ...document.querySelectorAll<HTMLElement>('#app > :not([data-print-root])'),
    ].filter((element) => getComputedStyle(element).display !== 'none').length
    return {
      rootShown: root !== null && getComputedStyle(root).display !== 'none',
      appShown,
      pages: pages.map((element, index) => {
        const box = element.getBoundingClientRect()
        const article = element.querySelector('article')
        const style = getComputedStyle(element)
        return {
          width: box.width,
          height: box.height,
          overflow: article ? article.scrollHeight - article.clientHeight : -1,
          breakAfter: style.breakAfter,
          last: index === pages.length - 1,
          controls: element.querySelectorAll('input, textarea, select, button, [data-drag-handle]')
            .length,
          colorAdjust:
            style.printColorAdjust || style.getPropertyValue('-webkit-print-color-adjust'),
        }
      }),
      pageRule: document.querySelector('style[data-print-page]')?.textContent ?? '',
    }
  })
  await page.emulateMedia({ media: 'screen' })
  return result
}

test('a long invoice prints as whole pages, A4, with nothing but the invoice', async ({ page }) => {
  await openWith(page, { lines: 40 })
  await expect(page.locator('[data-print-root] [data-page]').nth(1)).toBeAttached()
  // The page plan is measured again once the fonts have loaded, as Export PDF waits for.
  await expect
    .poll(async () => (await printedPages(page)).pages.every((printed) => printed.overflow <= 0))
    .toBe(true)
  const print = await printedPages(page)

  expect(print.rootShown).toBe(true)
  expect(print.appShown).toBe(0)
  expect(print.pageRule).toContain('size: 210mm 297mm')
  expect(print.pageRule).toContain('margin: 0')
  expect(print.pages.length).toBeGreaterThan(1)
  for (const printed of print.pages) {
    expect(printed.width).toBeCloseTo(210 * MM, 0)
    expect(printed.height).toBeCloseTo(297 * MM, 0)
    expect(printed.overflow).toBeLessThanOrEqual(0)
    expect(printed.controls).toBe(0)
    expect(printed.breakAfter).toBe(printed.last ? 'auto' : 'page')
    expect(printed.colorAdjust).toBe('exact')
  }
  // Every line is printed once, in order.
  const printedLines = await page
    .locator('[data-print-root] [data-line-id]')
    .evaluateAll((lines) => lines.map((line) => (line as HTMLElement).dataset.lineId))
  const editedLines = await page
    .getByTestId('sheet')
    .locator('[data-line-id]')
    .evaluateAll((lines) => lines.map((line) => (line as HTMLElement).dataset.lineId))
  expect(printedLines).toEqual(editedLines)
})

test('US Letter prints at Letter size', async ({ page }) => {
  await openWith(page, { pageSize: 'letter' })
  const print = await printedPages(page)
  expect(print.pageRule).toContain('size: 215.9mm 279.4mm')
  expect(print.pages[0]?.width).toBeCloseTo(215.9 * MM, 0)
  expect(print.pages[0]?.height).toBeCloseTo(279.4 * MM, 0)
})

test('the editor works: restore, drag and keyboard reordering', async ({ page }) => {
  await openWith(page, { lines: 3 })
  const sheet = page.getByTestId('sheet')
  await expect(sheet.getByLabel('Description, line 1')).toHaveValue('Service item 1')
  await expect
    .poll(() => page.evaluate(() => document.fonts.check('16px "Inter Variable"')))
    .toBe(true)

  const first = sheet.locator('[data-line-id]').first()
  await first.evaluate((row) => row.scrollIntoView({ block: 'center' }))
  await first.hover()
  const grip = await first.locator('[data-drag-handle]').boundingBox()
  const height = (await first.boundingBox())?.height ?? 0
  if (!grip) throw new Error('no grip')
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  for (let step = 1; step <= 20; step++) {
    await page.mouse.move(grip.x + grip.width / 2, grip.y + 4 + (height * 1.1 * step) / 20)
    await page.waitForTimeout(20)
  }
  await page.mouse.up()
  await expect(sheet.getByLabel('Description, line 1')).toHaveValue('Service item 2')

  await sheet.getByLabel('Description, line 1').click()
  await page.keyboard.press('Alt+ArrowDown')
  await expect(sheet.getByLabel('Description, line 2')).toHaveValue('Service item 2')
  await expect(sheet.getByLabel('Description, line 2')).toBeFocused()

  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
  await page.reload()
  await expect(sheet.getByLabel('Description, line 1')).toHaveValue('Service item 1')
  await expect(sheet.getByLabel('Description, line 2')).toHaveValue('Service item 2')
})
