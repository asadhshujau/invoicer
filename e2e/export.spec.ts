import { randomUUID } from 'node:crypto'
import { expect, test, type Download, type Page } from '@playwright/test'

// PDF export (Phase 5, PLAN.md §4.7, §5.5): the paged view feeds Preview, the PDF file
// and the print view, so all three have the same pages, with no controls on them.
// Runs in the phone and desktop projects; device-only checks skip themselves.

const A4 = { width: 595.28, height: 841.89 }
const LETTER = { width: 612, height: 792 }

interface Options {
  lines?: number
  pageSize?: 'a4' | 'letter'
}

/** A stored version-1 invoice, as the app itself would save it. */
function invoiceRecord({ lines = 3, pageSize = 'a4' }: Options = {}) {
  const now = new Date().toISOString()
  return {
    id: randomUUID(),
    schemaVersion: 1,
    title: 'TAX INVOICE',
    number: 'INV-0007',
    issueDate: '2026-12-02',
    paymentTerms: 'receipt',
    dueDate: '2026-12-02',
    reference: '',
    from: {
      name: 'Coral Reef Studio Pvt Ltd',
      address: 'M. Blue Lagoon\nMalé',
      tin: '1012345GST501',
      email: 'hello@example.com',
      phone: '',
      logoAssetId: null,
    },
    to: {
      name: 'Acme Pvt Ltd',
      address: 'H. Sunrise\nMalé',
      tin: '',
      email: '',
      phone: '',
      logoAssetId: null,
    },
    items: Array.from({ length: lines }, (_, index) => ({
      id: randomUUID(),
      description: `Service item ${index + 1}`,
      details:
        index % 6 === 2
          ? 'A longer description that wraps onto more than one line, so rows of different heights are measured before the pages break.'
          : '',
      quantityMilli: 1000 * ((index % 3) + 1),
      unitPriceMinor: 12_500,
      gstTreatment: 'standard',
    })),
    currency: 'MVR',
    mvrPerUsdE4: null,
    discount: null,
    serviceCharge: null,
    gst: { preset: 'general', rateMilliPercent: 8_000 },
    extraCharges: [],
    payments: [],
    notes: 'Thank you for your business.',
    paymentDetails: 'Bank of Maldives\nAccount 7730000123456',
    terms: '',
    signature: null,
    appearance: { template: 'classic', accent: '#3046b3', pageSize },
    createdAt: now,
    updatedAt: now,
  }
}

/** Opens the app on the given invoice, stored as the current one. */
async function openWith(page: Page, options: Options = {}) {
  const record = invoiceRecord(options)
  await page.goto('./')
  await expect(page.getByTestId('sheet')).toBeVisible()
  await page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('invoicer', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
    })
    const tx = db.transaction(['invoices', 'meta'], 'readwrite')
    tx.objectStore('invoices').put(value)
    tx.objectStore('meta').put(value.id, 'currentInvoiceId')
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB request failed'))
    })
    db.close()
  }, record)
  await page.reload()
  await expect(page.getByTestId('sheet')).toBeVisible()
  return record
}

/** Opens the export sheet the device's way and waits for the file. */
async function buildPdfFile(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByTestId('bottom-bar').getByRole('button', { name: 'Save PDF' }).click()
  } else {
    await page.getByRole('button', { name: 'More actions' }).click()
    await page.getByRole('menuitem', { name: 'Download PDF file' }).click()
  }
  await expect(page.getByTestId('export-status')).toContainText('Ready', { timeout: 30_000 })
}

async function savePdfFile(page: Page, isMobile: boolean): Promise<Download> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('button', { name: isMobile ? 'Save to phone' : 'Download', exact: true })
      .click(),
  ])
  return download
}

async function bytesOf(download: Download): Promise<Buffer> {
  const path = await download.path()
  const { readFile } = await import('node:fs/promises')
  return readFile(path)
}

/** Page count and page sizes (in points) of a PDF, read from its page objects. */
function readPdf(bytes: Buffer) {
  const text = bytes.toString('latin1')
  const pages = text.match(/\/Type\s*\/Page[^s]/g)?.length ?? 0
  const sizes = [
    ...text.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g),
  ].map((match) => ({ width: Number(match[3]), height: Number(match[4]) }))
  return { pages, sizes }
}

function expectSize(size: { width: number; height: number } | undefined, expected: typeof A4) {
  expect(size?.width).toBeCloseTo(expected.width, 0)
  expect(size?.height).toBeCloseTo(expected.height, 0)
}

/**
 * What the pages being captured hold: for each page, its rows, whether it shows the
 * column headings, how far its content runs past the page, and any controls on it.
 */
async function capturedPages(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('body > [inert] [data-page]')].map((element) => {
      const article = element.querySelector('article')
      return {
        rows: [...element.querySelectorAll<HTMLElement>('[data-line-id]')].map(
          (row) => row.dataset.lineId,
        ),
        heading: element.querySelector('[data-items-head]') !== null,
        overflow: article ? article.scrollHeight - article.clientHeight : -1,
        controls: element.querySelectorAll('input, textarea, select, button').length,
      }
    }),
  )
}

/** The print view as the browser prints it. */
async function printToPdf(page: Page) {
  await page.emulateMedia({ media: 'print' })
  const bytes = await page.pdf({ preferCSSPageSize: true, printBackground: true })
  await page.emulateMedia({ media: 'screen' })
  return readPdf(bytes)
}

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
