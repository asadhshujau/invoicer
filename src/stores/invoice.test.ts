import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toRaw } from 'vue'
import { DEFAULT_GST } from '@/domain/gst'
import { LIMITS, SCHEMA_VERSION } from '@/domain/invoice'
import { fullInvoice } from '@/domain/test-fixtures'
import { invoiceRepository, loadCurrentInvoice } from '@/storage/invoiceRepository'
import {
  getRawInvoice,
  makeStorageUnavailable,
  putInvoiceWithImages,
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
    await putInvoiceWithImages(stored)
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
    store.updateLine(added ?? '', { description: 'Export', gstTreatment: 'zeroRated' })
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
    store.updateDetails({ title: 'x'.repeat(LIMITS.textLength + 1) })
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

describe('editing actions', () => {
  async function loaded() {
    const store = useInvoiceStore()
    await store.load()
    return store
  }
  const firstLineId = (store: ReturnType<typeof useInvoiceStore>) =>
    store.invoice.items[0]?.id ?? ''

  describe('dates and payment terms', () => {
    it('moves the due date with the invoice date while a preset is chosen', async () => {
      const store = await loaded()
      store.setPaymentTerms('net15')
      store.setIssueDate('2026-12-10')
      expect(store.invoice.dueDate).toBe('2026-12-25')
    })

    it('sets the due date from the preset that is picked', async () => {
      const store = await loaded()
      store.setIssueDate('2026-12-02')
      store.setPaymentTerms('net30')
      expect(store.invoice.dueDate).toBe('2027-01-01')
      store.setPaymentTerms('receipt')
      expect(store.invoice.dueDate).toBe('2026-12-02')
    })

    it('switches to Custom when the due date is edited, and keeps it after that', async () => {
      const store = await loaded()
      store.setIssueDate('2026-12-02')
      store.setDueDate('2026-12-20')
      expect(store.invoice.paymentTerms).toBe('custom')
      store.setIssueDate('2026-12-05')
      expect(store.invoice.dueDate).toBe('2026-12-20')
      store.setPaymentTerms('custom')
      expect(store.invoice.dueDate).toBe('2026-12-20')
    })

    it('can clear the due date', async () => {
      const store = await loaded()
      store.setDueDate(null)
      expect(store.invoice.dueDate).toBeNull()
      expect(store.invoice.paymentTerms).toBe('custom')
    })

    it('ignores anything that is not a date', async () => {
      const store = await loaded()
      const before = store.invoice.issueDate
      store.setIssueDate('')
      store.setIssueDate('2026-02-30')
      store.setDueDate('soon')
      expect(store.invoice.issueDate).toBe(before)
      expect(store.revision).toBe(0)
    })
  })

  describe('page size', () => {
    it('switches between A4 and US Letter, and saves only a real change', async () => {
      const store = await loaded()
      expect(store.invoice.appearance.pageSize).toBe('a4')
      store.setPageSize('a4')
      expect(store.revision).toBe(0)
      store.setPageSize('letter')
      expect(store.invoice.appearance.pageSize).toBe('letter')
      expect(store.revision).toBe(1)
    })
  })

  describe('currency and GST', () => {
    it('switches currency without converting the typed numbers', async () => {
      const store = await loaded()
      store.updateLine(firstLineId(store), { unitPriceMinor: 150_000 })
      store.setCurrency('USD')
      expect(store.invoice.currency).toBe('USD')
      expect(store.invoice.items[0]?.unitPriceMinor).toBe(150_000)
      expect(store.totals.totalMinor).toBe(162_000)
    })

    it('turns GST off and on, with the default title following', async () => {
      const store = await loaded()
      store.setGst(null)
      expect(store.invoice.gst).toBeNull()
      expect(store.invoice.title).toBe('INVOICE')
      store.setGst('tourism')
      expect(store.invoice.gst).toEqual({ preset: 'tourism', rateMilliPercent: 17_000 })
      expect(store.invoice.title).toBe('TAX INVOICE')
    })

    it('keeps a title the person wrote', async () => {
      const store = await loaded()
      store.updateDetails({ title: 'Bill' })
      store.setGst(null)
      expect(store.invoice.title).toBe('Bill')
    })

    it('makes a typed rate custom, within 0–100%', async () => {
      const store = await loaded()
      store.setGstRate(12_500)
      expect(store.invoice.gst).toEqual({ preset: 'custom', rateMilliPercent: 12_500 })
      store.setGstRate(LIMITS.rateMilliPercent + 1)
      store.setGstRate(-1)
      expect(store.invoice.gst?.rateMilliPercent).toBe(12_500)
    })

    it('ignores a rate while GST is off', async () => {
      const store = await loaded()
      store.setGst(null)
      store.setGstRate(5_000)
      expect(store.invoice.gst).toBeNull()
    })

    it('starts a custom rate from the rate in use', async () => {
      const store = await loaded()
      store.setGstRate(12_500)
      store.setGst('general')
      store.setGst('custom')
      expect(store.invoice.gst).toEqual({ preset: 'custom', rateMilliPercent: 8_000 })
    })
  })

  describe('lines', () => {
    it('refuses a quantity and price that would break the limits', async () => {
      const store = await loaded()
      const id = firstLineId(store)
      expect(store.updateLine(id, { unitPriceMinor: LIMITS.amountMinor })).toBe(true)
      expect(store.updateLine(id, { quantityMilli: 2000 })).toBe(false)
      expect(store.invoice.items[0]?.quantityMilli).toBe(1000)
      expect(store.updateLine(id, { quantityMilli: -1 })).toBe(false)
    })

    it('stops adding lines at the limit', async () => {
      const store = await loaded()
      for (let i = 1; i < LIMITS.items; i++) store.addLine()
      expect(store.canAddLine).toBe(false)
      expect(store.addLine()).toBeNull()
      expect(store.duplicateLine(firstLineId(store))).toBeNull()
      expect(store.invoice.items).toHaveLength(LIMITS.items)
    })

    it('duplicates a line to just below it', async () => {
      const store = await loaded()
      const first = firstLineId(store)
      const last = store.addLine() ?? ''
      store.updateLine(first, { description: 'Design', unitPriceMinor: 500 })
      const copy = store.duplicateLine(first) ?? ''
      expect(store.invoice.items.map((item) => item.id)).toEqual([first, copy, last])
      expect(store.invoice.items[1]).toMatchObject({ description: 'Design', unitPriceMinor: 500 })
    })

    it('removes a line and puts it back where it was', async () => {
      const store = await loaded()
      const a = firstLineId(store)
      const b = store.addLine() ?? ''
      const c = store.addLine() ?? ''
      store.updateLine(b, { description: 'Middle' })
      const removed = store.removeLine(b)
      expect(store.invoice.items.map((item) => item.id)).toEqual([a, c])

      store.restoreLine(removed ?? expect.fail('nothing removed'))
      expect(store.invoice.items.map((item) => item.id)).toEqual([a, b, c])
      expect(store.invoice.items[1]?.description).toBe('Middle')
    })

    it('leaves a blank line when the only one is removed, and undo takes it away', async () => {
      const store = await loaded()
      const only = firstLineId(store)
      store.updateLine(only, { description: 'Only' })
      const removed = store.removeLine(only) ?? expect.fail('nothing removed')
      expect(store.invoice.items).toHaveLength(1)
      expect(store.invoice.items[0]?.id).toBe(removed.replacementId)

      store.restoreLine(removed)
      expect(store.invoice.items.map((item) => item.description)).toEqual(['Only'])
    })

    it('keeps the stand-in line on undo if something was typed into it', async () => {
      const store = await loaded()
      const removed = store.removeLine(firstLineId(store)) ?? expect.fail('nothing removed')
      store.updateLine(removed.replacementId ?? '', { description: 'Typed since' })
      store.restoreLine(removed)
      expect(store.invoice.items.map((item) => item.description)).toEqual(['', 'Typed since'])
    })

    it('does not restore a line twice', async () => {
      const store = await loaded()
      store.addLine()
      const removed = store.removeLine(firstLineId(store)) ?? expect.fail('nothing removed')
      store.restoreLine(removed)
      store.restoreLine(removed)
      expect(store.invoice.items).toHaveLength(2)
    })

    describe('moving', () => {
      async function threeLines() {
        const store = await loaded()
        const ids = [firstLineId(store), store.addLine() ?? '', store.addLine() ?? '']
        const order = () => store.invoice.items.map((item) => ids.indexOf(item.id))
        return { store, ids, order }
      }

      it('moves a line down and up', async () => {
        const { store, ids, order } = await threeLines()
        expect(store.moveLine(ids[0] ?? '', 2)).toBe(true)
        expect(order()).toEqual([1, 2, 0])
        expect(store.moveLine(ids[0] ?? '', 1)).toBe(true)
        expect(order()).toEqual([1, 0, 2])
        expect(store.moveLine(ids[2] ?? '', 0)).toBe(true)
        expect(order()).toEqual([2, 1, 0])
      })

      it('counts a move as a change only when the line goes somewhere new', async () => {
        const { store, ids, order } = await threeLines()
        const before = store.revision
        expect(store.moveLine(ids[1] ?? '', 1)).toBe(false)
        expect(store.revision).toBe(before)
        expect(store.moveLine(ids[1] ?? '', 0)).toBe(true)
        expect(store.revision).toBe(before + 1)
        expect(order()).toEqual([1, 0, 2])
      })

      it('refuses a place that is not among the lines, and a line that is not there', async () => {
        const { store, ids, order } = await threeLines()
        expect(store.moveLine(ids[0] ?? '', -1)).toBe(false)
        expect(store.moveLine(ids[0] ?? '', 3)).toBe(false)
        expect(store.moveLine(ids[0] ?? '', 1.5)).toBe(false)
        expect(store.moveLine('no-such-line', 0)).toBe(false)
        expect(order()).toEqual([0, 1, 2])
      })

      it('keeps the new order after a reload', async () => {
        const { store, ids } = await threeLines()
        store.moveLine(ids[2] ?? '', 0)
        await store.save()
        const reloaded = await reloadApp()
        expect(reloaded.invoice.items.map((item) => item.id)).toEqual([ids[2], ids[0], ids[1]])
      })
    })

    it('restores a removed line after a reload', async () => {
      const store = await loaded()
      store.addLine()
      const removed = store.removeLine(firstLineId(store)) ?? expect.fail('nothing removed')
      store.restoreLine(removed)
      await store.save()
      const reloaded = await reloadApp()
      expect(reloaded.invoice.items[0]?.id).toBe(removed.line.id)
    })
  })
})
