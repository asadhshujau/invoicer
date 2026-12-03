import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toRaw } from 'vue'
import { fullInvoice, invoiceWith } from '@/domain/test-fixtures'
import { assetRepository, deleteUnusedAssets } from '@/storage/assetRepository'
import { connect } from '@/storage/db'
import { invoiceRepository } from '@/storage/invoiceRepository'
import {
  makeStorageUnavailable,
  putInvoiceWithImages,
  putRawInvoice,
  simulateReload,
  storedAssetIds,
  useFreshDatabase,
} from '@/storage/test-utils'
import { useAssetsStore } from './assets'
import { useInvoiceStore } from './invoice'

// New invoice (PLAN.md §4.8, §4.14): the keep-details checkboxes, the number it is given,
// the open invoice saved first and kept, and an undo that restores everything including
// images and deletes the invoice New started.

const KEEP_DETAILS = { keepDetails: true, keepClient: false }
const KEEP_NOTHING = { keepDetails: false, keepClient: false }
const KEEP_BOTH = { keepDetails: true, keepClient: true }

/** A full invoice with the seller's logo and a signature, all stored. */
function stored() {
  return fullInvoice()
}

async function openStore() {
  setActivePinia(createPinia())
  const store = useInvoiceStore()
  await store.load()
  return { store, assets: useAssetsStore() }
}

async function openWith(invoice = stored()) {
  await putInvoiceWithImages(invoice)
  return openStore()
}

async function reload() {
  await simulateReload()
  return openStore()
}

/** Saves, then waits for the sweep of unused images the store starts after a save. */
async function settle(store: ReturnType<typeof useInvoiceStore>) {
  await store.save()
  await useAssetsStore().idle()
}

beforeEach(async () => {
  await useFreshDatabase()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

const NEXT = 'INV-0008'

describe('starting a new invoice', () => {
  it('keeps the business details when asked, under the number given', async () => {
    const old = stored()
    const { store, assets } = await openWith(old)
    await store.startNewInvoice(KEEP_DETAILS, NEXT)

    expect(store.invoice.id).not.toBe(old.id)
    expect(store.invoice.number).toBe(NEXT)
    expect(store.invoice.from).toEqual(old.from)
    expect(store.invoice.signature).toEqual(old.signature)
    expect(store.invoice.to.name).toBe('')
    expect(store.invoice.to.logoAssetId).toBeNull()
    expect(store.invoice.payments).toEqual([])
    expect(store.hasUnsavedChanges).toBe(true)
    // The kept images stay in memory.
    expect(assets.get(old.from.logoAssetId)).not.toBeNull()
    expect(assets.get(old.signature?.assetId)).not.toBeNull()
  })

  it('clears everything without keeping details', async () => {
    const { store, assets } = await openWith()
    await store.startNewInvoice(KEEP_NOTHING, NEXT)
    expect(store.invoice.number).toBe(NEXT)
    expect(store.invoice.from.name).toBe('')
    expect(store.invoice.from.logoAssetId).toBeNull()
    expect(store.invoice.signature).toBeNull()
    expect(assets.images.size).toBe(0)
  })

  it('keeps the client when asked', async () => {
    const old = stored()
    const { store } = await openWith(old)
    await store.startNewInvoice(KEEP_BOTH, NEXT)
    expect(store.invoice.to).toEqual(old.to)
    expect(store.invoice.items[0]?.description).toBe('')
    expect(store.invoice.payments).toEqual([])
  })

  it('saves the open invoice first, with what was typed last, and keeps it', async () => {
    const old = stored()
    const { store } = await openWith(old)
    store.updateDetails({ notes: 'Typed just now' })
    await store.startNewInvoice(KEEP_NOTHING, NEXT)
    await settle(store)

    expect((await invoiceRepository.list()).sort()).toEqual([old.id, store.invoice.id].sort())
    expect(await invoiceRepository.get(old.id)).toMatchObject({
      status: 'found',
      invoice: { notes: 'Typed just now' },
    })
    expect(await storedAssetIds()).toContain(old.from.logoAssetId)
    const after = await reload()
    expect(after.store.invoice.number).toBe(NEXT)
  })

  it('starts nothing when the open invoice cannot be saved', async () => {
    const old = stored()
    const { store } = await openWith(old)
    store.updateDetails({ notes: 'Typed just now' })
    // The device is out of space, so saving the open invoice fails.
    const db = await connect()
    vi.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    expect(await store.startNewInvoice(KEEP_NOTHING, NEXT)).toBeNull()
    expect(store.invoice.id).toBe(old.id)
    expect(store.invoice.notes).toBe('Typed just now')
  })
})

describe('undoing New', () => {
  it.each([
    { keepDetails: true, keepClient: false },
    { keepDetails: false, keepClient: false },
    { keepDetails: true, keepClient: true },
  ])('restores the previous invoice in full, with its images (%o)', async (choice) => {
    const old = stored()
    const { store, assets } = await openWith(old)
    const replaced = await store.startNewInvoice(choice, NEXT)
    if (!replaced) throw new Error('Not started')
    await settle(store)
    const startedId = store.invoice.id

    expect(await store.undoNewInvoice(replaced)).toBe('ok')
    expect(toRaw(store.invoice)).toEqual(old)
    for (const id of [old.from.logoAssetId, old.signature?.assetId]) {
      expect(assets.get(id)?.url).toMatch(/^blob:/)
    }
    await assets.idle()
    expect(await invoiceRepository.list()).toEqual([old.id])
    expect(await invoiceRepository.get(startedId)).toEqual({ status: 'missing' })

    const after = await reload()
    expect(toRaw(after.store.invoice)).toEqual(old)
    expect(after.assets.get(old.from.logoAssetId)).not.toBeNull()
  })

  it('works before the new invoice was ever saved', async () => {
    const old = stored()
    const { store } = await openWith(old)
    const replaced = await store.startNewInvoice(KEEP_NOTHING, NEXT)
    if (!replaced) throw new Error('Not started')
    await store.undoNewInvoice(replaced)
    expect(toRaw(store.invoice)).toEqual(old)
    await settle(store)
    expect(await invoiceRepository.list()).toEqual([old.id])
  })

  it('deletes images added to the new invoice that only it used', async () => {
    const { store, assets } = await openWith()
    const replaced = await store.startNewInvoice(KEEP_NOTHING, NEXT)
    if (!replaced) throw new Error('Not started')
    await store.setLogo({
      blob: new Blob([new Uint8Array(4)], { type: 'image/png' }),
      mime: 'image/png',
      width: 10,
      height: 10,
    })
    const added = store.invoice.from.logoAssetId
    await settle(store)
    expect(await storedAssetIds()).toContain(added)

    await store.undoNewInvoice(replaced)
    await assets.idle()
    expect(await storedAssetIds()).not.toContain(added)
    expect(assets.get(added)).toBeNull()
  })

  it('stores the images again if another tab cleared them meanwhile', async () => {
    const old = stored()
    const { store } = await openWith(old)
    const replaced = await store.startNewInvoice(KEEP_NOTHING, NEXT)
    if (!replaced) throw new Error('Not started')
    await settle(store)
    // Another tab deletes the previous invoice from the list, and its images go.
    await invoiceRepository.delete(old.id)
    await deleteUnusedAssets(() => [])
    expect(await storedAssetIds()).toEqual([])

    expect(await store.undoNewInvoice(replaced)).toBe('ok')
    await useAssetsStore().idle()
    const after = await reload()
    expect(toRaw(after.store.invoice)).toEqual(old)
    expect(after.assets.get(old.from.logoAssetId)?.blob.size).toBeGreaterThan(0)
  })

  it('still restores the invoice when an image cannot be stored again', async () => {
    const old = stored()
    const { store, assets } = await openWith(old)
    const replaced = await store.startNewInvoice(KEEP_NOTHING, NEXT)
    if (!replaced) throw new Error('Not started')
    await settle(store)
    await invoiceRepository.delete(old.id)
    await deleteUnusedAssets(() => [])
    vi.spyOn(assetRepository, 'put').mockRejectedValue(
      new DOMException('Full', 'QuotaExceededError'),
    )

    expect(await store.undoNewInvoice(replaced)).toBe('storageFull')
    expect(toRaw(store.invoice)).toEqual(old)
    expect(assets.get(old.from.logoAssetId)).not.toBeNull()
  })

  it('does nothing when the previous invoice is already back', async () => {
    const { store } = await openWith()
    const replaced = await store.startNewInvoice(KEEP_DETAILS, NEXT)
    if (!replaced) throw new Error('Not started')
    await store.undoNewInvoice(replaced)
    const revision = store.revision
    await store.undoNewInvoice(replaced)
    expect(store.revision).toBe(revision)
  })
})

describe('the next visit', () => {
  it('keeps both invoices and their images, even if the page closed during the undo', async () => {
    const old = stored()
    const { store } = await openWith(old)
    await store.startNewInvoice(KEEP_BOTH, NEXT)
    // The kept business details, with a new logo: the old one is only the old invoice's.
    await store.setLogo({
      blob: new Blob([new Uint8Array(4)], { type: 'image/png' }),
      mime: 'image/png',
      width: 10,
      height: 10,
    })
    await settle(store)

    const after = await reload()
    await after.assets.idle()
    expect(after.store.invoice.number).toBe(NEXT)
    expect(await invoiceRepository.list()).toHaveLength(2)
    expect(await storedAssetIds()).toContain(old.from.logoAssetId)
    expect(await storedAssetIds()).toContain(old.signature?.assetId)
  })

  it('never deletes a damaged record beside the current one', async () => {
    await putRawInvoice({ ...invoiceWith(), payments: 'lost' }, false)
    const { assets } = await openWith()
    await assets.idle()
    expect(await invoiceRepository.list()).toHaveLength(2)
  })
})

describe('when storage cannot be used', () => {
  it('starts and undoes in memory, images included', async () => {
    await makeStorageUnavailable()
    const { store, assets } = await openStore()
    await store.setLogo({
      blob: new Blob([new Uint8Array(4)], { type: 'image/png' }),
      mime: 'image/png',
      width: 10,
      height: 10,
    })
    const logo = store.invoice.from.logoAssetId
    store.updateParty('to', { name: 'Acme' })
    const replaced = await store.startNewInvoice(KEEP_NOTHING, NEXT)
    if (!replaced) throw new Error('Not started')
    expect(assets.get(logo)).toBeNull()

    expect(await store.undoNewInvoice(replaced)).toBe('ok')
    expect(store.invoice.to.name).toBe('Acme')
    expect(assets.get(logo)?.url).toMatch(/^blob:/)
  })
})
