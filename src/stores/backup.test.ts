import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseBackup } from '@/domain/backup'
import { fullInvoice } from '@/domain/test-fixtures'
import { invoiceRepository, readAllInvoices } from '@/storage/invoiceRepository'
import { referencedAssetIds } from '@/domain/images'
import type { Invoice } from '@/domain/invoice'
import {
  putRawAsset,
  putRawInvoice,
  simulateReload,
  storedAssetIds,
  testAsset,
  useFreshDatabase,
} from '@/storage/test-utils'
import { useAssetsStore, type HeldImage } from './assets'
import { useInvoiceStore } from './invoice'

// Backup (PLAN.md §4.10, §4.14, §5.3): a file that round-trips every invoice with its
// images, an import that adds invoices and opens the first, undone by deleting them all,
// and Load example, which starts a new invoice the same way.

async function openStore() {
  setActivePinia(createPinia())
  const store = useInvoiceStore()
  await store.load()
  return { store, assets: useAssetsStore() }
}

async function reload() {
  await simulateReload()
  return openStore()
}

async function settle(store: ReturnType<typeof useInvoiceStore>) {
  await store.save()
  await useAssetsStore().idle()
}

/** What the import flow does with a file: parse it, and turn its images into Blobs. */
function readBackup(text: string): { invoices: Invoice[]; images: HeldImage[] } {
  const parsed = parseBackup(text)
  if (!parsed.ok) throw new Error(parsed.problem)
  const images = parsed.images.map((image) => ({
    id: image.id,
    blob: new Blob([image.bytes as BlobPart], { type: image.mime }),
    mime: image.mime,
    width: 40,
    height: 20,
  }))
  return { invoices: parsed.invoices, images }
}

/** A PNG's signature and a few bytes: enough to be read as a PNG by its bytes. */
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])

async function putInvoiceWithImages(invoice: Invoice) {
  await putRawInvoice(structuredClone(invoice))
  for (const id of referencedAssetIds(invoice)) {
    await putRawAsset(testAsset(id, { blob: new Blob([PNG], { type: 'image/png' }) }))
  }
}

beforeEach(async () => {
  await useFreshDatabase()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('backup', () => {
  it('round-trips every invoice with its images, even after the originals are gone', async () => {
    const open = fullInvoice()
    // Another invoice sharing the logo and signature, as New with kept details makes.
    const other = {
      ...fullInvoice(),
      number: 'INV-0006',
      from: open.from,
      signature: open.signature,
    }
    await putRawInvoice(structuredClone(other), false)
    await putInvoiceWithImages(open)
    let { store } = await openStore()
    const text = JSON.stringify(await store.backupFile({ invoices: [other] }))

    // A fresh browser: nothing stored.
    await useFreshDatabase()
    ;({ store } = await openStore())
    const backup = readBackup(text)
    expect(backup.invoices.map((invoice) => invoice.id)).toEqual([open.id, other.id])
    const imported = await store.importInvoices(backup.invoices, backup.images)
    expect(imported?.result).toBe('ok')
    await settle(store)

    const reloaded = await reload()
    // The one that was open opens, exactly as it was, under its own ids.
    expect(reloaded.store.invoice).toEqual({ ...open, updatedAt: reloaded.store.invoice.updatedAt })
    expect(reloaded.assets.get(open.from.logoAssetId)).not.toBeNull()
    expect(reloaded.assets.get(open.signature?.assetId)).not.toBeNull()
    const stored = await readAllInvoices()
    expect(stored.invoices.find((invoice) => invoice.id === other.id)).toEqual(other)
    expect(await storedAssetIds()).toEqual([open.from.logoAssetId, open.signature?.assetId].sort())
  })

  it('adds invoices beside the open one; Undo opens it again and deletes them all', async () => {
    const current = fullInvoice()
    await putInvoiceWithImages(current)
    const { store } = await openStore()
    const first = { ...fullInvoice(), number: 'INV-0099' }
    const second = { ...fullInvoice(), number: 'INV-0100' }
    const images = [first, second].flatMap((invoice) =>
      referencedAssetIds(invoice).map((id) => ({
        id,
        blob: new Blob([PNG], { type: 'image/png' }),
        mime: 'image/png' as const,
        width: 40,
        height: 20,
      })),
    )

    const imported = await store.importInvoices([first, second], images)
    if (!imported) throw new Error('Not imported')
    expect(store.invoice.number).toBe('INV-0099')
    await settle(store)
    expect(await invoiceRepository.list()).toHaveLength(3)

    await store.undoNewInvoice(imported.replaced)
    await settle(store)
    expect(store.invoice.id).toBe(current.id)
    expect(await invoiceRepository.list()).toEqual([current.id])
    expect(await storedAssetIds()).toEqual(
      [current.from.logoAssetId, current.signature?.assetId].sort(),
    )
  })
})

describe('load example', () => {
  it('starts a new invoice with the sample, keeping the open one, and can be undone', async () => {
    const current = { ...fullInvoice(), number: 'INV-0042' }
    await putInvoiceWithImages(current)
    const { store } = await openStore()

    const replaced = await store.loadExample('INV-0043')
    if (!replaced) throw new Error('Not loaded')
    expect(store.invoice.number).toBe('INV-0043')
    expect(store.invoice.from.name).toBe('Coral Lane Design Studio')
    expect(store.totals.status).toBe('partiallyPaid')
    await settle(store)
    expect(await invoiceRepository.list()).toHaveLength(2)

    await store.undoNewInvoice(replaced)
    await settle(store)
    expect(store.invoice).toEqual(current)
    expect(await invoiceRepository.list()).toEqual([current.id])
  })
})
