import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PreparedImage } from '@/domain/images'
import { simulateReload, storedAssetIds, useFreshDatabase } from '@/storage/test-utils'
import { useAssetsStore } from './assets'
import { useInvoiceStore } from './invoice'

// The signature (PLAN.md §4.10): the same Add / Replace / Remove pattern as a logo, with
// the signer's name kept alongside it, and an undo that puts both back.

function image(): PreparedImage {
  return {
    blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
    mime: 'image/png',
    width: 300,
    height: 100,
  }
}

async function openStore() {
  setActivePinia(createPinia())
  const store = useInvoiceStore()
  await store.load()
  return { store, assets: useAssetsStore() }
}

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

describe('signature', () => {
  it('is stored with its signer name and restored after a reload', async () => {
    let { store, assets } = await openStore()
    expect(await store.setSignature(image())).toBe('ok')
    store.setSignerName('A. Manager')
    const id = store.invoice.signature?.assetId ?? ''
    expect(assets.get(id)).not.toBeNull()
    await saveAndSweep(store)

    await simulateReload()
    ;({ store, assets } = await openStore())
    expect(store.invoice.signature).toEqual({ assetId: id, signerName: 'A. Manager' })
    expect(assets.get(id)?.width).toBe(300)
  })

  it('keeps the signer name when the signature is replaced, and deletes the old image', async () => {
    const { store } = await openStore()
    await store.setSignature(image())
    store.setSignerName('A. Manager')
    const first = store.invoice.signature?.assetId
    await saveAndSweep(store)

    await store.setSignature(image())
    expect(store.invoice.signature?.signerName).toBe('A. Manager')
    expect(store.invoice.signature?.assetId).not.toBe(first)
    await saveAndSweep(store)
    expect(await storedAssetIds()).toEqual([store.invoice.signature?.assetId])
  })

  it('goes with its name on Remove, and Undo brings both back', async () => {
    const { store } = await openStore()
    await store.setSignature(image())
    store.setSignerName('A. Manager')
    const id = store.invoice.signature?.assetId
    await saveAndSweep(store)

    const removed = store.removeSignature()
    expect(store.invoice.signature).toBeNull()
    await saveAndSweep(store)
    expect(await storedAssetIds()).toEqual([])

    expect(removed).not.toBeNull()
    if (removed) expect(await store.restoreSignature(removed)).toBe('ok')
    expect(store.invoice.signature).toEqual({ assetId: id, signerName: 'A. Manager' })
    await saveAndSweep(store)
    expect(await storedAssetIds()).toEqual([id])
  })

  it('has no signer name without a signature', async () => {
    const { store } = await openStore()
    const revision = store.revision
    store.setSignerName('Nobody')
    expect(store.invoice.signature).toBeNull()
    expect(store.revision).toBe(revision)
    expect(store.removeSignature()).toBeNull()
  })
})
