import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Download, type Page } from '@playwright/test'

// Shared by the end-to-end specs: a stored invoice to start from, and ways to make and
// read the PDF file and the print view.

export const A4 = { width: 595.28, height: 841.89 }
export const LETTER = { width: 612, height: 792 }

export interface Options {
  lines?: number
  pageSize?: 'a4' | 'letter'
  /** Payments as [date, amount in minor units]. */
  payments?: [string, number][]
}

/** A stored version-1 invoice, as the app itself would save it. */
export function invoiceRecord({ lines = 3, pageSize = 'a4', payments = [] }: Options = {}) {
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
    payments: payments.map(([date, amountMinor]) => ({
      id: randomUUID(),
      date,
      amountMinor,
      note: '',
      settling: false,
    })),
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
export async function openWith(page: Page, options: Options = {}) {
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

/** Draws a signature in the open signature pad and uses it. */
export async function drawSignature(page: Page) {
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

/** Opens the export sheet the device's way and waits for the file. */
export async function buildPdfFile(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByTestId('bottom-bar').getByRole('button', { name: 'Save PDF' }).click()
  } else {
    await page.getByRole('button', { name: 'More actions' }).click()
    await page.getByRole('menuitem', { name: 'Download PDF file' }).click()
  }
  await expect(page.getByTestId('export-status')).toContainText('Ready', { timeout: 30_000 })
}

export async function savePdfFile(page: Page, isMobile: boolean): Promise<Download> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('button', { name: isMobile ? 'Save to phone' : 'Download', exact: true })
      .click(),
  ])
  return download
}

export async function bytesOf(download: Download): Promise<Buffer> {
  return readFile(await download.path())
}

/** Page count and page sizes (in points) of a PDF, read from its page objects. */
export function readPdf(bytes: Buffer) {
  const text = bytes.toString('latin1')
  const pages = text.match(/\/Type\s*\/Page[^s]/g)?.length ?? 0
  const sizes = [
    ...text.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g),
  ].map((match) => ({ width: Number(match[3]), height: Number(match[4]) }))
  return { pages, sizes }
}

export function expectSize(
  size: { width: number; height: number } | undefined,
  expected: typeof A4,
) {
  expect(size?.width).toBeCloseTo(expected.width, 0)
  expect(size?.height).toBeCloseTo(expected.height, 0)
}

/**
 * What the pages being captured hold: for each page, its rows, whether it shows the
 * column headings, how far its content runs past the page, and any controls on it.
 */
export async function capturedPages(page: Page) {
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
export async function printToPdf(page: Page) {
  await page.emulateMedia({ media: 'print' })
  const bytes = await page.pdf({ preferCSSPageSize: true, printBackground: true })
  await page.emulateMedia({ media: 'screen' })
  return readPdf(bytes)
}

/** Opens the app and waits until its files are stored and it controls the page. */
export async function openInstalled(page: Page, url = './') {
  await page.goto(url)
  await expect(page.getByTestId('sheet')).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  // The first visit is not controlled by the worker it installed; the next load is.
  if (!(await page.evaluate(() => navigator.serviceWorker.controller !== null))) {
    await page.reload()
    await expect(page.getByTestId('sheet')).toBeVisible()
  }
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
}

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
}

/**
 * The build served on an address of its own, as GitHub Pages serves it, where a test can
 * publish a new version. Playwright's routing does not see the browser fetching sw.js to
 * check for updates, and the shared preview server must not change under other tests.
 */
export async function serveBuild() {
  let version = 0
  const server = createServer((request, response) => {
    void (async () => {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname
      const file = normalize(join(dist, path.endsWith('/') ? `${path}index.html` : path))
      try {
        if (!file.startsWith(dist)) throw new Error('outside the build')
        let body: Buffer | string = await readFile(file)
        // Every deploy changes sw.js, if only its list of files; that is what the
        // browser compares.
        if (path.endsWith('/sw.js') && version > 0) body = `${body.toString()}\n// v${version}\n`
        response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain' })
        response.end(body)
      } catch {
        response.writeHead(404).end()
      }
    })()
  })
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://localhost:${port}/`,
    /** Deploys a new version and has the browser check for it, as on its next visit. */
    async publishNewVersion(page: Page) {
      version += 1
      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration()
        await registration?.update()
      })
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

export type ServedBuild = Awaited<ReturnType<typeof serveBuild>>
