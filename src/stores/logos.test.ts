import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PreparedImage } from '@/domain/images'
import { fullInvoice } from '@/domain/test-fixtures'
import { assetRepository } from '@/storage/assetRepository'
import { loadCurrentInvoice } from '@/storage/invoiceRepository'
import {
  makeStorageUnavailable,
  putInvoiceWithImages,
  putRawAsset,
  putRawInvoice,
  simulateReload,
  storedAssetIds,
  testAsset,
  useFreshDatabase,
} from '@/storage/test-utils'
import { useAssetsStore } from './assets'
import { useInvoiceStore } from './invoice'

// The seller's logo (PLAN.md §4.4): stored as a Blob, restored with the invoice, and
// deleted from storage once the saved invoice no longer uses it. The client has none.

function image(bytes = 4): PreparedImage {
  return {
    blob: new Blob([new Uint8Array(bytes)], { type: 'image/png' }),
    mime: 'image/png',
    width: 64,
    height: 32,
  }
}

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

/** Saves, then waits for the sweep of unused images the store starts after a save. */
async function saveAndSweep(store: ReturnType<typeof useInvoiceStore>) {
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

describe('adding a logo', () => {
  it('stores the image, shows it, and restores it after a reload', async () => {
    const { store, assets } = await openStore()
    expect(await store.setLogo(image(10))).toBe('ok')
    const id = store.invoice.from.logoAssetId
    expect(id).not.toBeNull()
    expect(assets.get(id)?.url).toMatch(/^blob:/)
    expect(store.hasUnsavedChanges).toBe(true)
    await store.save()

    const after = await reload()
    expect(after.store.invoice.from.logoAssetId).toBe(id)
    expect(after.assets.get(id)).toMatchObject({ mime: 'image/png', width: 64, height: 32 })
    expect(after.assets.get(id)?.blob.size).toBe(10)
  })

  it('is the seller’s only: the client never gets one', async () => {
    const { store } = await openStore()
    await store.setLogo(image())
    expect(store.invoice.from.logoAssetId).not.toBeNull()
    expect(store.invoice.to.logoAssetId).toBeNull()
  })

  it('has the images in memory before the store reports ready', async () => {
    const stored = fullInvoice()
    await putInvoiceWithImages(stored)
    setActivePinia(createPinia())
    const store = useInvoiceStore()
    const assets = useAssetsStore()
    await store.load()
    expect(assets.get(stored.from.logoAssetId)).not.toBeNull()
    expect(assets.get(stored.signature?.assetId)).not.toBeNull()
  })

  it('leaves the invoice as it was when the device is out of space', async () => {
    const { store } = await openStore()
    vi.spyOn(assetRepository, 'put').mockRejectedValue(
      new DOMException('Full', 'QuotaExceededError'),
    )
    expect(await store.setLogo(image())).toBe('storageFull')
    expect(store.invoice.from.logoAssetId).toBeNull()
    expect(store.hasUnsavedChanges).toBe(false)
  })

  it('reports any other storage failure plainly', async () => {
    const { store } = await openStore()
    vi.spyOn(assetRepository, 'put').mockRejectedValue(new Error('Disk on fire'))
    expect(await store.setLogo(image())).toBe('failed')
    expect(store.invoice.from.logoAssetId).toBeNull()
  })
})

describe('replacing a logo', () => {
  it('deletes the old image from storage once the invoice is saved', async () => {
    const { store, assets } = await openStore()
    await store.setLogo(image())
    const first = store.invoice.from.logoAssetId
    await saveAndSweep(store)
    const revoke = vi.spyOn(URL, 'revokeObjectURL')

    await store.setLogo(image())
    const second = store.invoice.from.logoAssetId
    expect(second).not.toBe(first)
    expect(assets.get(first)).toBeNull()
    expect(revoke).toHaveBeenCalledTimes(1)

    await saveAndSweep(store)
    expect(await storedAssetIds()).toEqual([second])
  })
})

describe('removing a logo', () => {
  it('clears the logo and deletes its image once the invoice is saved', async () => {
    const { store, assets } = await openStore()
    await store.setLogo(image())
    const id = store.invoice.from.logoAssetId
    await saveAndSweep(store)
    const revoke = vi.spyOn(URL, 'revokeObjectURL')

    const removed = store.removeLogo()
    expect(removed?.image.id).toBe(id)
    expect(store.invoice.from.logoAssetId).toBeNull()
    expect(assets.get(id)).toBeNull()
    expect(revoke).toHaveBeenCalledTimes(1)

    await saveAndSweep(store)
    expect(await storedAssetIds()).toEqual([])
    const after = await reload()
    expect(after.store.invoice.from.logoAssetId).toBeNull()
  })

  it('returns null when there is no logo', async () => {
    const { store } = await openStore()
    expect(store.removeLogo()).toBeNull()
    expect(store.hasUnsavedChanges).toBe(false)
  })

  it('can be undone after the image was deleted from storage', async () => {
    const { store, assets } = await openStore()
    await store.setLogo(image(7))
    const id = store.invoice.from.logoAssetId
    await saveAndSweep(store)
    const removed = store.removeLogo()
    await saveAndSweep(store)
    expect(await storedAssetIds()).toEqual([])

    expect(removed && (await store.restoreLogo(removed))).toBe('ok')
    expect(store.invoice.from.logoAssetId).toBe(id)
    expect(assets.get(id)?.url).toMatch(/^blob:/)
    await saveAndSweep(store)

    const after = await reload()
    expect(after.store.invoice.from.logoAssetId).toBe(id)
    expect(after.assets.get(id)?.blob.size).toBe(7)
  })

  it('can be undone before anything was saved', async () => {
    const { store } = await openStore()
    await store.setLogo(image())
    const removed = store.removeLogo()
    expect(removed && (await store.restoreLogo(removed))).toBe('ok')
    await saveAndSweep(store)
    expect(await storedAssetIds()).toEqual([store.invoice.from.logoAssetId])
  })
})

describe('cleaning up', () => {
  it('drops a logo whose image is missing, and saves the invoice without it', async () => {
    const stored = fullInvoice()
    await putRawInvoice(structuredClone(stored))
    const { store } = await openStore()
    expect(store.invoice.from.logoAssetId).toBeNull()
    expect(store.invoice.signature).toBeNull()
    expect(store.hasUnsavedChanges).toBe(true)
    await store.save()
    const loaded = await loadCurrentInvoice()
    expect(loaded.status === 'found' && loaded.invoice.from.logoAssetId).toBeNull()
  })

  it('drops a client logo from an older invoice, and deletes its image once saved', async () => {
    const stored = { ...fullInvoice(), to: { ...fullInvoice().to, logoAssetId: 'client-logo' } }
    await putInvoiceWithImages(stored)
    const { store, assets } = await openStore()
    expect(store.invoice.to.logoAssetId).toBeNull()
    expect(store.invoice.from.logoAssetId).toBe(stored.from.logoAssetId)
    expect(assets.get('client-logo')).toBeNull()
    expect(store.hasUnsavedChanges).toBe(true)

    await saveAndSweep(store)
    expect(await storedAssetIds()).not.toContain('client-logo')
    expect(await storedAssetIds()).toContain(stored.from.logoAssetId)
    const loaded = await loadCurrentInvoice()
    expect(loaded.status === 'found' && loaded.invoice.to.logoAssetId).toBeNull()
  })

  it('treats a damaged image like a missing one', async () => {
    const stored = fullInvoice()
    await putInvoiceWithImages(stored)
    await putRawAsset({ id: stored.from.logoAssetId, blob: 'not a blob' })
    const { store } = await openStore()
    expect(store.invoice.from.logoAssetId).toBeNull()
    expect(store.invoice.signature).toEqual(stored.signature)
  })

  it('deletes images left behind by an earlier visit when the app opens', async () => {
    const stored = fullInvoice()
    await putInvoiceWithImages(stored)
    await putRawAsset(testAsset('left-behind'))
    await openStore()
    await useAssetsStore().idle()
    expect(await storedAssetIds()).not.toContain('left-behind')
    expect(await storedAssetIds()).toContain(stored.from.logoAssetId)
  })

  it('keeps every image while a damaged invoice is stored beside the current one', async () => {
    await putRawAsset(testAsset('maybe-the-damaged-ones'))
    await putRawInvoice({ ...fullInvoice(), payments: 'lost' })
    const { store } = await openStore()
    expect(store.storageIssue).toBe('unreadable')
    await store.setLogo(image())
    await saveAndSweep(store)
    expect(await storedAssetIds()).toContain('maybe-the-damaged-ones')
  })

  it('deletes a logo removed while a save was in progress, after the next save', async () => {
    const { store } = await openStore()
    await store.setLogo(image())
    const saving = store.save()
    store.removeLogo()
    await saving
    await useAssetsStore().idle()
    await saveAndSweep(store)
    expect(await storedAssetIds()).toEqual([])
  })

  it('keeps a logo added while a save was in progress', async () => {
    const { store } = await openStore()
    store.updateDetails({ notes: 'typing' })
    const saving = store.save()
    await store.setLogo(image())
    await saving
    await saveAndSweep(store)
    expect(await storedAssetIds()).toEqual([store.invoice.from.logoAssetId])
  })
})

describe('when storage cannot be used', () => {
  it('shows the logo from memory and stores nothing', async () => {
    await makeStorageUnavailable()
    const { store, assets } = await openStore()
    const put = vi.spyOn(assetRepository, 'put')
    expect(await store.setLogo(image())).toBe('ok')
    expect(assets.get(store.invoice.from.logoAssetId)?.url).toMatch(/^blob:/)
    expect(put).not.toHaveBeenCalled()
  })
})
