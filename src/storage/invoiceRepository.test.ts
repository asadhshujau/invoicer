import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive, toRaw } from 'vue'
import { IDBFactory } from 'fake-indexeddb'
import { INVOICE_V1 } from '@/domain/fixtures/invoice-v1'
import { SCHEMA_VERSION } from '@/domain/invoice'
import { fullInvoice, invoiceWith } from '@/domain/test-fixtures'
import { connect, DB_NAME, DB_VERSION, disconnect, StorageUnavailableError } from './db'
import {
  deleteUnlessCurrent,
  InvalidInvoiceError,
  invoiceRepository,
  loadCurrentInvoice,
  readAllInvoices,
  saveCurrentInvoice,
  setCurrentInvoice,
} from './invoiceRepository'
import { getMeta, setMeta } from './meta'
import {
  getRawInvoice,
  makeStorageUnavailable,
  putRawInvoice,
  simulateReload,
  useFreshDatabase,
} from './test-utils'

beforeEach(useFreshDatabase)

describe('database', () => {
  it('creates the invoices, assets and meta stores at version 1', async () => {
    const db = await connect()
    expect(db.name).toBe(DB_NAME)
    expect(db.version).toBe(DB_VERSION)
    expect([...db.objectStoreNames].sort()).toEqual(['assets', 'invoices', 'meta'])
  })

  it('reports IndexedDB missing as unavailable', async () => {
    await makeStorageUnavailable()
    await expect(connect()).rejects.toBeInstanceOf(StorageUnavailableError)
  })

  it('reports a refusal to open as unavailable', async () => {
    await disconnect()
    vi.stubGlobal('indexedDB', {
      open() {
        throw new DOMException('Denied', 'SecurityError')
      },
    })
    await expect(connect()).rejects.toBeInstanceOf(StorageUnavailableError)
  })

  it('tries again on the next call after a failed open', async () => {
    await makeStorageUnavailable()
    await expect(connect()).rejects.toThrow()
    vi.stubGlobal('indexedDB', new IDBFactory())
    await expect(connect()).resolves.toBeDefined()
  })
})

describe('current invoice', () => {
  it('is missing on a first visit', async () => {
    expect(await loadCurrentInvoice()).toEqual({ status: 'missing' })
  })

  it('is restored exactly after a reload', async () => {
    const invoice = fullInvoice()
    await saveCurrentInvoice(invoice)
    await simulateReload()
    expect(await loadCurrentInvoice()).toEqual({ status: 'found', invoice, migrated: false })
  })

  it('follows the latest save when the id changes', async () => {
    const first = fullInvoice()
    const second = invoiceWith({ number: 'INV-0008' })
    await saveCurrentInvoice(first)
    await saveCurrentInvoice(second)
    const loaded = await loadCurrentInvoice()
    expect(loaded.status === 'found' && loaded.invoice.id).toBe(second.id)
  })

  it('saves a Vue reactive invoice as plain data', async () => {
    const invoice = reactive(fullInvoice())
    await saveCurrentInvoice(invoice)
    const raw = await getRawInvoice(invoice.id)
    expect(raw).toEqual(structuredClone(toRaw(invoice)))
  })

  it('writes the invoice as it was when save was called', async () => {
    const invoice = fullInvoice()
    const saving = saveCurrentInvoice(invoice)
    invoice.number = 'changed after save'
    await saving
    const loaded = await loadCurrentInvoice()
    expect(loaded.status === 'found' && loaded.invoice.number).toBe('INV-0007')
  })

  it('refuses to write an invoice that would not read back, and keeps the stored one', async () => {
    const good = fullInvoice()
    await saveCurrentInvoice(good)
    const bad = { ...good, items: [] }
    await expect(saveCurrentInvoice(bad)).rejects.toBeInstanceOf(InvalidInvoiceError)
    expect(await loadCurrentInvoice()).toEqual({ status: 'found', invoice: good, migrated: false })
  })

  it('reads a stored version-1 record', async () => {
    await putRawInvoice(structuredClone(INVOICE_V1))
    const loaded = await loadCurrentInvoice()
    expect(loaded.status).toBe('found')
    expect(loaded.status === 'found' && loaded.invoice.schemaVersion).toBe(SCHEMA_VERSION)
  })

  it('reports a damaged record and leaves it in place', async () => {
    const damaged = { ...fullInvoice(), items: 'not a list' }
    await putRawInvoice(damaged)
    const loaded = await loadCurrentInvoice()
    expect(loaded.status).toBe('invalid')
    expect(await getRawInvoice(damaged.id)).toEqual(damaged)
  })

  it('reports a record from a newer version and leaves it in place', async () => {
    const newer = { ...fullInvoice(), schemaVersion: SCHEMA_VERSION + 1, newField: true }
    await putRawInvoice(newer)
    expect(await loadCurrentInvoice()).toEqual({ status: 'newer', version: SCHEMA_VERSION + 1 })
    expect(await getRawInvoice(newer.id)).toEqual(newer)
  })

  it('is missing when the stored pointer leads nowhere', async () => {
    await setMeta('currentInvoiceId', 'gone')
    expect(await loadCurrentInvoice()).toEqual({ status: 'missing' })
  })

  it('ignores a pointer of the wrong type', async () => {
    const db = await connect()
    await db.put('meta', 42, 'currentInvoiceId')
    expect(await getMeta('currentInvoiceId')).toBeNull()
    expect(await loadCurrentInvoice()).toEqual({ status: 'missing' })
  })
})

describe('invoiceRepository', () => {
  it('puts, lists, gets and deletes by id', async () => {
    const a = fullInvoice()
    const b = invoiceWith({ number: 'INV-0002' })
    await invoiceRepository.put(a)
    await invoiceRepository.put(b)
    expect((await invoiceRepository.list()).sort()).toEqual([a.id, b.id].sort())
    expect(await invoiceRepository.get(b.id)).toEqual({
      status: 'found',
      invoice: b,
      migrated: false,
    })

    await invoiceRepository.delete(a.id)
    expect(await invoiceRepository.get(a.id)).toEqual({ status: 'missing' })
    expect(await invoiceRepository.list()).toEqual([b.id])
  })

  it('validates before writing', async () => {
    const bad = { ...fullInvoice(), currency: 'EUR' } as unknown as ReturnType<typeof fullInvoice>
    await expect(invoiceRepository.put(bad)).rejects.toBeInstanceOf(InvalidInvoiceError)
    expect(await invoiceRepository.list()).toEqual([])
  })
})

describe('meta', () => {
  it('stores each value and reads it back', async () => {
    await setMeta('lastInvoiceNumber', 'INV-0042')
    await setMeta('printHintSeen', true)
    await simulateReload()
    expect(await getMeta('lastInvoiceNumber')).toBe('INV-0042')
    expect(await getMeta('printHintSeen')).toBe(true)
    expect(await getMeta('currentInvoiceId')).toBeNull()
  })
})

describe('after New', () => {
  it('deletes the previous invoice once another one is current', async () => {
    const previous = invoiceWith()
    const next = invoiceWith()
    await saveCurrentInvoice(previous)
    await saveCurrentInvoice(next)
    expect(await deleteUnlessCurrent(previous.id)).toBe(true)
    expect(await invoiceRepository.list()).toEqual([next.id])
  })

  it('keeps the previous invoice while it is still the current one', async () => {
    const previous = invoiceWith()
    await saveCurrentInvoice(previous)
    expect(await deleteUnlessCurrent(previous.id)).toBe(false)
    expect(await loadCurrentInvoice()).toMatchObject({ status: 'found' })
  })
})

describe('the invoice list', () => {
  it('reads every readable invoice, and counts the ones it cannot read', async () => {
    const first = invoiceWith()
    const second = fullInvoice()
    const damaged = { ...invoiceWith(), payments: 'lost' }
    const newer = { ...invoiceWith(), schemaVersion: SCHEMA_VERSION + 1 }
    await putRawInvoice(structuredClone(first), false)
    await putRawInvoice(damaged, false)
    await putRawInvoice(newer, false)
    await saveCurrentInvoice(second)

    const read = await readAllInvoices()
    expect(read.invoices.map((invoice) => invoice.id).sort()).toEqual([first.id, second.id].sort())
    expect(read.unreadable).toBe(2)
    expect(read.ids).toHaveLength(4)
    // Reading never changes what is stored.
    expect(await invoiceRepository.list()).toHaveLength(4)
  })

  it('reads an older invoice through the migrations', async () => {
    await putRawInvoice(structuredClone(INVOICE_V1), false)
    const read = await readAllInvoices()
    expect(read.invoices).toHaveLength(1)
    expect(read.unreadable).toBe(0)
  })

  it('makes an invoice opened from the list the one the app opens to', async () => {
    const first = invoiceWith()
    const second = invoiceWith()
    await putRawInvoice(structuredClone(first), false)
    await saveCurrentInvoice(second)
    await setCurrentInvoice(first.id)
    expect(await loadCurrentInvoice()).toMatchObject({ status: 'found', invoice: { id: first.id } })
  })
})
