import { expect, test, type Page } from '@playwright/test'

// Startup against the browser's real IndexedDB. Editing through the sheet, and the
// edit → reload → restored journey, are added with the sheet editor in Phase 3.

/** Writes a raw record into the app's database and makes it the current invoice. */
async function storeRawInvoice(page: Page, record: { id: string } & Record<string, unknown>) {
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
}

async function readRawInvoice(page: Page, id: string): Promise<unknown> {
  return page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('invoicer', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
    })
    const value = await new Promise((resolve, reject) => {
      const request = db.transaction('invoices').objectStore('invoices').get(key)
      request.onsuccess = () => resolve(request.result as unknown)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
    })
    db.close()
    return value
  }, id)
}

const sheet = (page: Page) => page.getByTestId('sheet')
const notice = (page: Page) => page.getByRole('status')

test('first visit opens the database and shows the sheet with no notice', async ({ page }) => {
  await page.goto('./')
  await expect(sheet(page)).toBeVisible()
  await expect(page.getByTestId('sheet-skeleton')).toHaveCount(0)
  await expect(notice(page)).toHaveText('')

  const stores = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('invoicer')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
    })
    const names = { version: db.version, stores: [...db.objectStoreNames].sort() }
    db.close()
    return names
  })
  expect(stores).toEqual({ version: 1, stores: ['assets', 'invoices', 'meta'] })
})

test('a damaged invoice is reported and kept, and a blank one is started', async ({ page }) => {
  await page.goto('./')
  await expect(sheet(page)).toBeVisible()
  const damaged = { id: 'damaged-1', schemaVersion: 1, items: 'not a list' }
  await storeRawInvoice(page, damaged)

  await page.reload()
  await expect(notice(page)).toContainText('couldn’t be opened')
  await expect(sheet(page)).toBeVisible()
  expect(await readRawInvoice(page, damaged.id)).toEqual(damaged)
})

test('an invoice from a newer version is left alone', async ({ page }) => {
  await page.goto('./')
  await expect(sheet(page)).toBeVisible()
  const newer = { id: 'newer-1', schemaVersion: 999, futureField: true }
  await storeRawInvoice(page, newer)

  await page.reload()
  await expect(notice(page)).toContainText('newer version of Invoicer')
  expect(await readRawInvoice(page, newer.id)).toEqual(newer)
})

test('when IndexedDB is refused, the app still opens and says changes will be lost', async ({
  page,
}) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Blocked for this test', 'SecurityError')
    }
  })
  await page.goto('./')
  await expect(sheet(page)).toBeVisible()
  await expect(notice(page)).toContainText('changes will be lost')

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBe(0)
  await page.screenshot({ path: test.info().outputPath('storage-unavailable.png') })
})
