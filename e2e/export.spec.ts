import { expect, test } from '@playwright/test'
import {
  A4,
  LETTER,
  buildPdfFile,
  bytesOf,
  capturedPages,
  drawSignature,
  expectSize,
  openWith,
  printToPdf,
  readPdf,
  savePdfFile,
} from './helpers'

// PDF export (Phase 5, PLAN.md §4.7, §5.5): the paged view feeds Preview, the PDF file
// and the print view, so all three have the same pages, with no controls on them.
// Runs in the phone and desktop projects; device-only checks skip themselves.

test('a short invoice is one page, in the PDF file and in the print view', async ({
  page,
  isMobile,
}) => {
  await openWith(page, { lines: 3 })
  await buildPdfFile(page, isMobile)
  await expect(page.getByTestId('export-file-name')).toHaveText(
    'Tax Invoice INV-0007 - Acme Pvt Ltd.pdf',
  )

  const download = await savePdfFile(page, isMobile)
  expect(download.suggestedFilename()).toBe('Tax Invoice INV-0007 - Acme Pvt Ltd.pdf')
  const bytes = await bytesOf(download)
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  const file = readPdf(bytes)
  expect(file.pages).toBe(1)
  expectSize(file.sizes[0], A4)

  await page.keyboard.press('Escape')
  const print = await printToPdf(page)
  expect(print.pages).toBe(1)
  expectSize(print.sizes[0], A4)
})

test('a 40-line invoice breaks cleanly, the same in the PDF file and the print view', async ({
  page,
  isMobile,
}) => {
  const record = await openWith(page, { lines: 40 })
  await buildPdfFile(page, isMobile)

  const pages = await capturedPages(page)
  expect(pages.length).toBeGreaterThan(1)
  for (const captured of pages) {
    // Nothing runs past a page's foot, and no page carries a control.
    expect(captured.overflow).toBeLessThanOrEqual(0)
    expect(captured.controls).toBe(0)
    if (captured.rows.length) expect(captured.heading).toBe(true)
  }
  // Every line appears exactly once, in order: no row is split or repeated.
  expect(pages.flatMap((captured) => captured.rows)).toEqual(record.items.map((item) => item.id))

  const file = readPdf(await bytesOf(await savePdfFile(page, isMobile)))
  expect(file.pages).toBe(pages.length)

  await page.keyboard.press('Escape')
  const print = await printToPdf(page)
  expect(print.pages).toBe(pages.length)
})

for (const { name, before, field, emptied } of [
  // Longer terms push the foot of the invoice down, past the page break.
  { name: 'the notes above it', before: 'notes', field: 'Terms', emptied: [] },
  // With no notes, payment details or terms, a longer address does it.
  {
    name: 'the totals above it, when there are no notes',
    before: 'totals',
    field: 'Your address',
    emptied: ['Notes', 'Payment details'],
  },
]) {
  test(`the signature never starts a page without ${name}`, async ({ page, isMobile }) => {
    await openWith(page, { lines: 6 })
    const sheet = page.getByTestId('sheet')
    for (const label of emptied) await sheet.getByLabel(label, { exact: true }).fill('')
    await sheet.getByRole('button', { name: 'Add signature' }).click()
    await page.getByRole('menuitem', { name: 'Draw signature' }).click()
    await drawSignature(page)
    await expect(sheet.getByTestId('signature-image')).toBeVisible()

    const grown = sheet.getByLabel(field, { exact: true })
    let text = ''
    let carried = false
    for (let line = 1; line <= 60 && !carried; line++) {
      text += `${line}. One more line of text.\n`
      await grown.fill(text)
      await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
      const pages = await page.evaluate(() =>
        [...document.querySelectorAll('[data-print-root] [data-page]')].map((element) =>
          [...element.querySelectorAll<HTMLElement>('[data-block]')].map(
            (block) => block.dataset.block,
          ),
        ),
      )
      // It starts with everything on one page, so the break is crossed on the way.
      if (line === 1) expect(pages).toHaveLength(1)
      const withSignature = pages.find((blocks) => blocks.includes('signature'))
      expect(withSignature?.[0], `with ${line} lines`).not.toBe('signature')
      carried = withSignature?.[0] === before
    }
    // The break did fall just above that part at some point.
    expect(carried).toBe(true)

    // The PDF file and the print view have the same two pages.
    await buildPdfFile(page, isMobile)
    const captured = await capturedPages(page)
    expect(captured).toHaveLength(2)
    for (const one of captured) expect(one.overflow).toBeLessThanOrEqual(0)
    expect(readPdf(await bytesOf(await savePdfFile(page, isMobile))).pages).toBe(2)
    await page.keyboard.press('Escape')
    expect((await printToPdf(page)).pages).toBe(2)
  })
}

test('the page plan holds while print styles apply', async ({ page }) => {
  await openWith(page, { lines: 40 })
  const printPages = page.locator('[data-print-root] [data-page]')
  await expect.poll(() => printPages.count()).toBeGreaterThan(1)
  const count = await printPages.count()

  // Print styles hide the copy the pages are measured from. Measuring it then would
  // see nothing and collapse the invoice onto one cut-off page.
  await page.emulateMedia({ media: 'print' })
  await page.waitForTimeout(500)
  expect(await printPages.count()).toBe(count)
  await page.emulateMedia({ media: 'screen' })
})

test('US Letter pages are US Letter in both exports', async ({ page, isMobile }) => {
  await openWith(page, { lines: 3, pageSize: 'letter' })
  await buildPdfFile(page, isMobile)
  const file = readPdf(await bytesOf(await savePdfFile(page, isMobile)))
  expectSize(file.sizes[0], LETTER)
  await page.keyboard.press('Escape')
  expectSize((await printToPdf(page)).sizes[0], LETTER)
})

test('exporting fetches nothing from other sites', async ({ page, isMobile, baseURL }) => {
  const elsewhere: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith(baseURL ?? '') && !/^(blob|data):/.test(url)) elsewhere.push(url)
  })
  await openWith(page, { lines: 3 })
  await buildPdfFile(page, isMobile)
  expect(elsewhere).toEqual([])
})

test.describe('on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'Phone-only checks')

  test('Preview shows the real pages, fitted to the screen', async ({ page }) => {
    await openWith(page, { lines: 40 })
    await page.getByRole('radio', { name: 'Preview' }).click()
    const preview = page.getByTestId('preview')
    await expect(preview.locator('[data-page]').first()).toBeVisible()
    await expect.poll(() => preview.locator('[data-page]').count()).toBeGreaterThan(1)
    expect(await preview.locator('input, textarea, select, button').count()).toBe(0)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)

    await page.getByRole('radio', { name: 'Edit' }).click()
    await expect(page.getByLabel('Client name')).toHaveValue('Acme Pvt Ltd')
  })

  test('Share sends the file itself, named after the invoice', async ({ page }) => {
    await page.addInitScript(() => {
      const shared: { name: string; type: string; size: number }[] = []
      Object.assign(window, { shared })
      navigator.canShare = (data?: ShareData) => (data?.files?.length ?? 0) > 0
      navigator.share = (data?: ShareData) => {
        for (const file of data?.files ?? [])
          shared.push({ name: file.name, type: file.type, size: file.size })
        return Promise.resolve()
      }
    })
    await openWith(page, { lines: 3 })
    await buildPdfFile(page, true)
    await page.getByRole('button', { name: 'Share' }).click()
    const shared = await page.evaluate(() => (window as unknown as { shared: unknown[] }).shared)
    expect(shared).toEqual([
      {
        name: 'Tax Invoice INV-0007 - Acme Pvt Ltd.pdf',
        type: 'application/pdf',
        size: expect.any(Number) as unknown,
      },
    ])
  })

  test('without file sharing, only Save is offered', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: undefined })
    })
    await openWith(page, { lines: 3 })
    await buildPdfFile(page, true)
    await expect(page.getByRole('button', { name: 'Save to phone' })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Share' })).toHaveCount(0)
  })

  test('a browser that ignores Print is offered the PDF file instead', async ({ page }) => {
    await page.addInitScript(() => {
      window.print = () => undefined
    })
    await openWith(page, { lines: 3 })
    await page.getByRole('button', { name: 'More actions' }).click()
    await page.getByRole('menuitem', { name: 'Print' }).click()
    const message = page.getByRole('dialog', { name: 'The print window didn’t open' })
    await expect(message).toBeVisible({ timeout: 5_000 })
    await message.getByRole('button', { name: 'Save PDF file' }).click()
    await expect(page.getByTestId('export-status')).toContainText('Ready', { timeout: 30_000 })
  })
})

test.describe('on a computer', () => {
  test.skip(({ isMobile }) => isMobile, 'Computer-only checks')

  test('Export PDF explains "Save as PDF" once, then opens the print view', async ({ page }) => {
    await page.addInitScript(() => {
      const titles: string[] = []
      Object.assign(window, { titles })
      // The real print view would block the test; this one opens and closes at once.
      window.print = () => {
        window.dispatchEvent(new Event('beforeprint'))
        titles.push(document.title)
        window.dispatchEvent(new Event('afterprint'))
      }
    })
    await openWith(page, { lines: 3 })
    const titles = () => page.evaluate(() => (window as unknown as { titles: string[] }).titles)

    await page.getByRole('button', { name: 'Export PDF' }).click()
    const hint = page.getByRole('dialog', { name: 'Save as PDF' })
    await expect(hint).toBeVisible()
    await hint.getByRole('button', { name: 'Open print window' }).click()
    await expect.poll(titles).toEqual(['Tax Invoice INV-0007 - Acme Pvt Ltd'])
    await expect(page).toHaveTitle('Invoicer')

    // Seen once, then not again, even after a reload.
    await page.reload()
    await expect(page.getByTestId('sheet')).toBeVisible()
    await page.getByRole('button', { name: 'Export PDF' }).click()
    await expect.poll(titles).toEqual(['Tax Invoice INV-0007 - Acme Pvt Ltd'])
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})
