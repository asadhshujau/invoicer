import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseBackup, withNewIds } from '@/domain/backup'
import { fullInvoice } from '@/domain/test-fixtures'
import { invoiceRepository } from '@/storage/invoiceRepository'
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

// Backup (PLAN.md §4.10, §5.3): a file that round-trips an invoice with its images, an
// import that replaces the invoice and can be undone, and Load example, which works the
// same way.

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

/** What the import flow does with a file: parse it, then give its images new ids. */
function readBackup(text: string): {
  invoice: ReturnType<typeof fullInvoice>
  images: HeldImage[]
} {
  const parsed = parseBackup(text)
  if (!parsed.ok) throw new Error(parsed.problem)
  const images = parsed.images.map((image) => ({
    id: image.id,
    blob: new Blob([image.bytes as BlobPart], { type: image.mime }),
    mime: image.mime,
    width: 40,
    height: 20,
  }))
  return withNewIds(parsed.invoice, images)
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
  it('round-trips an invoice with its images, even after the originals are gone', async () => {
    const original = fullInvoice()
    await putInvoiceWithImages(original)
    let { store } = await openStore()
    const text = JSON.stringify(await store.backupFile())

    // A fresh browser: nothing stored.
    await useFreshDatabase()
    ;({ store } = await openStore())
    const backup = readBackup(text)
    const { result } = await store.importInvoice(backup.invoice, backup.images)
    expect(result).toBe('ok')
    await settle(store)

    const reloaded = await reload()
    const assets = reloaded.assets
    const { from, signature } = reloaded.store.invoice
    // The same invoice under new ids: its own, and its images'.
    expect(reloaded.store.invoice).toEqual({
      ...original,
      id: reloaded.store.invoice.id,
      from: { ...original.from, logoAssetId: from.logoAssetId },
      signature: { signerName: original.signature?.signerName, assetId: signature?.assetId },
      updatedAt: reloaded.store.invoice.updatedAt,
    })
    expect(reloaded.store.invoice.id).not.toBe(original.id)
    expect(from.logoAssetId).not.toBe(original.from.logoAssetId)
    // The images came with it, under their new ids.
    expect(assets.get(from.logoAssetId)).not.toBeNull()
    expect(assets.get(signature?.assetId)).not.toBeNull()
    expect(await storedAssetIds()).toEqual([from.logoAssetId, signature?.assetId].sort())
  })

  it('replaces the current invoice; Undo puts it back, and the import is deleted', async () => {
    const current = fullInvoice()
    await putInvoiceWithImages(current)
    const { store } = await openStore()
    const backup = readBackup(JSON.stringify(await store.backupFile()))
    backup.invoice.number = 'INV-0099'

    const { replaced } = await store.importInvoice(backup.invoice, backup.images)
    expect(store.invoice.number).toBe('INV-0099')

    await store.undoNewInvoice(replaced)
    await settle(store)
    expect(store.invoice.id).toBe(current.id)
    expect(await invoiceRepository.list()).toEqual([current.id])
    expect(await storedAssetIds()).toEqual(
      [current.from.logoAssetId, current.signature?.assetId].sort(),
    )
  })

  it('deletes the replaced invoice and its images once the undo offer ends', async () => {
    const current = fullInvoice()
    await putInvoiceWithImages(current)
    const { store } = await openStore()
    const backup = readBackup(JSON.stringify(await store.backupFile()))
    const { replaced } = await store.importInvoice(backup.invoice, backup.images)

    await store.discardPreviousInvoice(replaced)
    await settle(store)
    expect(await invoiceRepository.list()).toEqual([store.invoice.id])
    expect(await storedAssetIds()).toEqual(
      [store.invoice.from.logoAssetId, store.invoice.signature?.assetId].sort(),
    )
  })
})

describe('load example', () => {
  it('fills the sheet with the sample, keeping the number, and can be undone', async () => {
    const current = { ...fullInvoice(), number: 'INV-0042' }
    await putInvoiceWithImages(current)
    const { store } = await openStore()

    const replaced = store.loadExample()
    expect(store.invoice.number).toBe('INV-0042')
    expect(store.invoice.from.name).toBe('Coral Lane Design Studio')
    expect(store.totals.status).toBe('partiallyPaid')

    await store.undoNewInvoice(replaced)
    expect(store.invoice).toEqual(current)
  })
})
