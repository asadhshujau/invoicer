import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toRaw } from 'vue'
import { DEFAULT_GST } from '@/domain/gst'
import { SCHEMA_VERSION } from '@/domain/invoice'
import { fullInvoice } from '@/domain/test-fixtures'
import { invoiceRepository, loadCurrentInvoice } from '@/storage/invoiceRepository'
import {
  getRawInvoice,
  makeStorageUnavailable,
  putRawInvoice,
  simulateReload,
  useFreshDatabase,
} from '@/storage/test-utils'
import { useInvoiceStore } from './invoice'

/** A fresh page: new Pinia, new database connection. Stored data stays. */
async function reloadApp() {
  await simulateReload()
  setActivePinia(createPinia())
  const store = useInvoiceStore()
  await store.load()
  return store
}

beforeEach(async () => {
  await useFreshDatabase()
  setActivePinia(createPinia())
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('load', () => {
  it('is not ready until stored data has been read', async () => {
    const store = useInvoiceStore()
    expect(store.ready).toBe(false)
    const loading = store.load()
    expect(store.ready).toBe(false)
    await loading
    expect(store.ready).toBe(true)
  })

  it('starts a blank MVR invoice with 8% GST on a first visit, and stores nothing yet', async () => {
    const store = useInvoiceStore()
    await store.load()
    expect(store.invoice.currency).toBe('MVR')
    expect(store.invoice.gst).toEqual(DEFAULT_GST)
    expect(store.invoice.number).toBe('INV-0001')
    expect(store.storageIssue).toBeNull()
    expect(store.saveState).toBe('saved')
    await store.save()
    expect(await invoiceRepository.list()).toEqual([])
  })

  it('restores the stored invoice exactly', async () => {
    const stored = fullInvoice()
    await putRawInvoice(structuredClone(stored))
    const store = useInvoiceStore()
    await store.load()
    expect(store.invoice).toEqual(stored)
    expect(store.hasUnsavedChanges).toBe(false)
  })

  it('loads once: a second call does not undo edits made since', async () => {
    const store = useInvoiceStore()
    await store.load()
    store.updateDetails({ number: 'INV-0005' })
    await store.load()
    expect(store.invoice.number).toBe('INV-0005')
    expect(store.revision).toBe(1)
  })
})

describe('edit, save, reload', () => {
  it('restores every change after a reload', async () => {
    const store = useInvoiceStore()
    await store.load()
    store.updateDetails({ number: 'INV-0042', reference: 'PO-9', notes: 'Thanks' })
    store.updateParty('from', { name: 'Reef Studio', tin: '1000001GST501' })
    store.updateParty('to', { name: 'Acme', address: 'Malé\nMaldives' })
    const firstLine = store.invoice.items[0]?.id ?? ''
    store.updateLine(firstLine, {
      description: 'Design',
      quantityMilli: 2500,
      unitPriceMinor: 1999,
    })
    const added = store.addLine()
    store.updateLine(added, { description: 'Export', gstTreatment: 'zeroRated' })
    await store.save()
    const edited = structuredClone(toRaw(store.invoice))

    const reloaded = await reloadApp()
    expect(reloaded.invoice).toEqual(edited)
    expect(reloaded.invoice.items.map((item) => item.description)).toEqual(['Design', 'Export'])
  })

  it('counts each change and stamps updatedAt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-02T08:00:00Z'))
    const store = useInvoiceStore()
    await store.load()
    expect(store.revision).toBe(0)

    vi.setSystemTime(new Date('2026-12-02T09:15:00Z'))
    store.updateDetails({ title: 'INVOICE' })
    expect(store.revision).toBe(1)
    expect(store.invoice.updatedAt).toBe('2026-12-02T09:15:00.000Z')
    expect(store.saveState).toBe('pending')
    vi.useRealTimers()
  })

  it('adds a line after a given line', async () => {
    const store = useInvoiceStore()
    await store.load()
    const first = store.invoice.items[0]?.id ?? ''
    const last = store.addLine()
    const middle = store.addLine(first)
    expect(store.invoice.items.map((item) => item.id)).toEqual([first, middle, last])
  })

  it('ignores an update to a line that no longer exists', async () => {
    const store = useInvoiceStore()
    await store.load()
    store.updateLine('gone', { description: 'x' })
    expect(store.revision).toBe(0)
  })

  it('does not overlap saves, and the last change is the one stored', async () => {
    const store = useInvoiceStore()
    await store.load()
    store.updateDetails({ number: 'A' })
    const first = store.save()
    store.updateDetails({ number: 'B' })
    const second = store.save()
    expect(store.saveState).toBe('saving')
    await Promise.all([first, second])

    expect(store.saveState).toBe('saved')
    const loaded = await loadCurrentInvoice()
    expect(loaded.status === 'found' && loaded.invoice.number).toBe('B')
  })

  it('stores the migrated record on the first change after loading an older one', async () => {
    const stored = fullInvoice()
    await putRawInvoice(structuredClone(stored))
    const store = useInvoiceStore()
    await store.load()
    store.updateDetails({ notes: 'Edited' })
    await store.save()
    const raw = (await getRawInvoice(stored.id)) as { schemaVersion: number; notes: string }
    expect(raw.schemaVersion).toBe(SCHEMA_VERSION)
    expect(raw.notes).toBe('Edited')
  })
})

describe('when storage cannot be used', () => {
  it('keeps working in memory and says changes will not be kept', async () => {
    await makeStorageUnavailable()
    const store = useInvoiceStore()
    await store.load()
    expect(store.ready).toBe(true)
    expect(store.storageIssue).toBe('unavailable')
    expect(store.saveState).toBe('off')

    store.updateDetails({ number: 'INV-0099' })
    await store.save()
    expect(store.invoice.number).toBe('INV-0099')
    expect(store.saveError).toBeNull()
  })

  it('leaves a newer version’s invoice alone and saves nothing', async () => {
    const newer = { ...fullInvoice(), schemaVersion: SCHEMA_VERSION + 1 }
    await putRawInvoice(newer)
    const store = useInvoiceStore()
    await store.load()
    expect(store.storageIssue).toBe('newerVersion')
    expect(store.saveState).toBe('off')

    store.updateDetails({ number: 'typed meanwhile' })
    await store.save()
    expect(await invoiceRepository.list()).toEqual([newer.id])
    expect(await getRawInvoice(newer.id)).toEqual(newer)
  })

  it('starts a blank invoice beside a damaged one, without deleting it', async () => {
    const damaged = { ...fullInvoice(), payments: 'lost' }
    await putRawInvoice(damaged)
    const store = useInvoiceStore()
    await store.load()
    expect(store.storageIssue).toBe('unreadable')
    expect(store.invoice.id).not.toBe(damaged.id)
    expect(store.canPersist).toBe(true)

    store.updateDetails({ number: 'INV-0100' })
    await store.save()
    expect(await getRawInvoice(damaged.id)).toEqual(damaged)
    const reloaded = await reloadApp()
    expect(reloaded.invoice.number).toBe('INV-0100')
    expect(reloaded.storageIssue).toBeNull()
  })
})

describe('when a save fails', () => {
  it('says the device is out of space, then recovers on the next save', async () => {
    const store = useInvoiceStore()
    await store.load()
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })

    store.updateDetails({ number: 'INV-0002' })
    await store.save()
    expect(store.saveError).toBe('storageFull')
    expect(store.saveState).toBe('error')
    expect(store.hasUnsavedChanges).toBe(true)

    put.mockRestore()
    await store.save()
    expect(store.saveError).toBeNull()
    expect(store.saveState).toBe('saved')
    const loaded = await loadCurrentInvoice()
    expect(loaded.status === 'found' && loaded.invoice.number).toBe('INV-0002')
  })

  it('refuses to store an invoice that would not read back', async () => {
    const store = useInvoiceStore()
    await store.load()
    const line = store.invoice.items[0]?.id ?? ''
    store.updateLine(line, { quantityMilli: -1 })
    await store.save()
    expect(store.saveError).toBe('failed')
    expect(await invoiceRepository.list()).toEqual([])
  })
})

describe('persistent storage', () => {
  it('is requested once, after the first successful save, not on load', async () => {
    const persist = vi.fn(() => Promise.resolve(true))
    vi.stubGlobal('navigator', {
      ...navigator,
      storage: { persisted: () => Promise.resolve(false), persist },
    })
    const store = useInvoiceStore()
    await store.load()
    expect(persist).not.toHaveBeenCalled()

    store.updateDetails({ notes: 'one' })
    await store.save()
    store.updateDetails({ notes: 'two' })
    await store.save()
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1))
  })
})
