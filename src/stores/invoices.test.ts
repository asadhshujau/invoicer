import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toRaw } from 'vue'
import { fullInvoice, invoiceWith } from '@/domain/test-fixtures'
import { connect } from '@/storage/db'
import { invoiceRepository, loadCurrentInvoice } from '@/storage/invoiceRepository'
import {
  makeStorageUnavailable,
  putInvoiceWithImages,
  putRawInvoice,
  simulateReload,
  storedAssetIds,
  useFreshDatabase,
} from '@/storage/test-utils'
import { useAssetsStore } from './assets'
import { useInvoicesStore } from './invoices'
import { useInvoiceStore } from './invoice'

// The invoice list (PLAN.md §4.14): every invoice kept, opened from the list with the
// open one saved first, duplicated, and deleted with an undo; the next number never one
// in use.

async function openStore() {
  setActivePinia(createPinia())
  const store = useInvoiceStore()
  await store.load()
  const invoices = useInvoicesStore()
  await invoices.load()
  return { store, invoices, assets: useAssetsStore() }
}

async function reload() {
  await simulateReload()
  return openStore()
}

async function settle(store: ReturnType<typeof useInvoiceStore>) {
  await store.save()
  await useAssetsStore().idle()
}

/** Two stored invoices: an older one, and the open one, which has the logo and signature. */
async function twoInvoices() {
  const older = invoiceWith({
    number: 'INV-0006',
    to: { ...invoiceWith().to, name: 'Book Corner' },
    createdAt: '2026-11-01T09:00:00.000Z',
  })
  const open = { ...fullInvoice(), createdAt: '2026-12-01T09:00:00.000Z' }
  await putRawInvoice(structuredClone(older), false)
  await putInvoiceWithImages(open)
  return { older, open, ...(await openStore()) }
}

beforeEach(async () => {
  await useFreshDatabase()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the list', () => {
  it('lists every invoice newest first, the open one as it is in memory', async () => {
    const { store, invoices, open, older } = await twoInvoices()
    store.updateParty('to', { name: 'Typed, not saved yet' })
    expect(invoices.summaries.map((summary) => summary.id)).toEqual([open.id, older.id])
    expect(invoices.summaries[0]?.client).toBe('Typed, not saved yet')
  })

  it('lists only the open invoice on a first visit', async () => {
    const { store, invoices } = await openStore()
    expect(invoices.summaries.map((summary) => summary.id)).toEqual([store.invoice.id])
  })

  it('counts the stored invoices it cannot read, and never lists them', async () => {
    await putRawInvoice({ ...invoiceWith(), payments: 'lost' }, false)
    const { invoices } = await twoInvoices()
    expect(invoices.unreadable).toBe(1)
    expect(invoices.summaries).toHaveLength(2)
  })

  it('numbers the next invoice after the newest, skipping numbers in use', async () => {
    const { store, invoices, older } = await twoInvoices()
    expect(invoices.nextNumber).toBe('INV-0008')
    // An older invoice open: the next number still follows the newest.
    expect(await store.openInvoice(older.id)).toBe('ok')
    expect(invoices.nextNumber).toBe('INV-0008')
    store.updateDetails({ number: 'INV-0008' })
    expect(invoices.nextNumber).toBe('INV-0009')
  })
})

describe('opening an invoice', () => {
  it('saves the open one first, opens the other with its images, and is restored on reload', async () => {
    const { store, assets, open, older } = await twoInvoices()
    store.updateDetails({ notes: 'Typed just now' })

    expect(await store.openInvoice(older.id)).toBe('ok')
    expect(toRaw(store.invoice)).toEqual(older)
    expect(store.hasUnsavedChanges).toBe(false)
    // The open invoice's images are no longer held in memory.
    expect(assets.get(open.from.logoAssetId)).toBeNull()
    expect(await invoiceRepository.get(open.id)).toMatchObject({
      invoice: { notes: 'Typed just now' },
    })

    const after = await reload()
    expect(after.store.invoice.id).toBe(older.id)
    expect(await after.store.openInvoice(open.id)).toBe('ok')
    expect(after.assets.get(open.from.logoAssetId)?.url).toMatch(/^blob:/)
  })

  it('stays put when the open invoice cannot be saved', async () => {
    const { store, open, older } = await twoInvoices()
    store.updateDetails({ notes: 'Typed just now' })
    const db = await connect()
    vi.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    expect(await store.openInvoice(older.id)).toBe('notSaved')
    expect(store.invoice.id).toBe(open.id)
    expect(store.invoice.notes).toBe('Typed just now')
  })

  it('says so when the invoice is no longer there', async () => {
    const { store, open, older } = await twoInvoices()
    await invoiceRepository.delete(older.id)
    expect(await store.openInvoice(older.id)).toBe('unreadable')
    expect(store.invoice.id).toBe(open.id)
  })
})

describe('duplicating an invoice', () => {
  it('opens a copy under the next number, without its payments, and can be undone', async () => {
    const { store, invoices, open } = await twoInvoices()
    const result = await store.duplicateInvoice(open.id, invoices.nextNumber)
    if (typeof result === 'string') throw new Error(result)

    expect(store.invoice.id).not.toBe(open.id)
    expect(store.invoice.number).toBe('INV-0008')
    expect(store.invoice.to).toEqual(open.to)
    expect(store.invoice.payments).toEqual([])
    expect(store.invoice.from.logoAssetId).toBe(open.from.logoAssetId)
    await settle(store)
    expect(await invoiceRepository.list()).toHaveLength(3)

    await store.undoNewInvoice(result)
    await settle(store)
    expect(store.invoice.id).toBe(open.id)
    expect(await invoiceRepository.list()).toHaveLength(2)
    // The shared images stay: the original still uses them.
    expect(await storedAssetIds()).toContain(open.from.logoAssetId)
  })

  it('copies an invoice that is not open, showing the images it shares', async () => {
    const { store, assets, older, open } = await twoInvoices()
    await store.openInvoice(older.id)
    const result = await store.duplicateInvoice(open.id, 'INV-0008')
    if (typeof result === 'string') throw new Error(result)
    expect(store.invoice.to.name).toBe(open.to.name)
    expect(assets.get(store.invoice.from.logoAssetId)?.url).toMatch(/^blob:/)
  })
})

describe('deleting an invoice', () => {
  it('deletes one that is not open, and the undo puts it back with its images', async () => {
    const { store, open, older } = await twoInvoices()
    await store.openInvoice(older.id)
    const deleted = await store.deleteInvoice(open.id, { openId: null, number: 'INV-0008' })
    if (!deleted) throw new Error('Not deleted')
    expect(store.invoice.id).toBe(older.id)
    expect(await invoiceRepository.list()).toEqual([older.id])
    // A sweep now would take its images, as nothing stored uses them.
    await store.setLogo({
      blob: new Blob([new Uint8Array(4)], { type: 'image/png' }),
      mime: 'image/png',
      width: 10,
      height: 10,
    })
    await settle(store)
    expect(await storedAssetIds()).not.toContain(open.from.logoAssetId)

    expect(await store.restoreInvoice(deleted)).toBe('ok')
    expect(await invoiceRepository.get(open.id)).toMatchObject({ status: 'found' })
    expect(await storedAssetIds()).toContain(open.from.logoAssetId)
    expect(store.invoice.id).toBe(older.id)
  })

  it('opens the given invoice in place of the open one, and the undo reopens it', async () => {
    const { store, assets, open, older } = await twoInvoices()
    const deleted = await store.deleteInvoice(open.id, { openId: older.id, number: 'INV-0008' })
    if (!deleted) throw new Error('Not deleted')
    expect(store.invoice.id).toBe(older.id)
    expect(await invoiceRepository.list()).toEqual([older.id])
    expect(await loadCurrentInvoice()).toMatchObject({ invoice: { id: older.id } })

    await store.restoreInvoice(deleted)
    expect(toRaw(store.invoice)).toEqual(open)
    expect(assets.get(open.from.logoAssetId)?.url).toMatch(/^blob:/)
    expect((await invoiceRepository.list()).sort()).toEqual([older.id, open.id].sort())
  })

  it('starts a blank invoice, keeping the business details, when the last one goes', async () => {
    const open = fullInvoice()
    await putInvoiceWithImages(open)
    const { store } = await openStore()
    const deleted = await store.deleteInvoice(open.id, { openId: null, number: 'INV-0008' })
    if (!deleted) throw new Error('Not deleted')
    expect(store.invoice.number).toBe('INV-0008')
    expect(store.invoice.from).toEqual(open.from)
    expect(store.invoice.to.name).toBe('')
    expect(await invoiceRepository.list()).toEqual([store.invoice.id])

    // The undo brings it back and deletes the blank one.
    await store.restoreInvoice(deleted)
    await useAssetsStore().idle()
    expect(store.invoice.id).toBe(open.id)
    expect(await invoiceRepository.list()).toEqual([open.id])
    const after = await reload()
    expect(after.store.invoice.id).toBe(open.id)
  })

  it('works in memory when storage cannot be used', async () => {
    await makeStorageUnavailable()
    const { store, invoices } = await openStore()
    store.updateParty('to', { name: 'Acme' })
    const id = store.invoice.id
    expect(invoices.summaries).toHaveLength(1)
    const deleted = await store.deleteInvoice(id, { openId: null, number: 'INV-0002' })
    if (!deleted) throw new Error('Not deleted')
    expect(store.invoice.number).toBe('INV-0002')
    await store.restoreInvoice(deleted)
    expect(store.invoice.id).toBe(id)
    expect(store.invoice.to.name).toBe('Acme')
  })
})
