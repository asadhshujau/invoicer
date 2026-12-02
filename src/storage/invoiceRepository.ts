import type { Invoice } from '@/domain/invoice'
import { readStoredInvoice } from '@/domain/migrations'
import { parseInvoice } from '@/domain/schema'
import { connect } from './db'
import { getMeta } from './meta'

/**
 * Invoices by id (PLAN.md §5.4). v1 keeps one record and points `currentInvoiceId` at
 * it; a list of invoices later needs no change here.
 *
 * Reads are migrated and validated before they leave this module. Writes are validated
 * too, so nothing is stored that could not be read back.
 */

export type StoredInvoice =
  | { status: 'found'; invoice: Invoice; migrated: boolean }
  /** No record with that id. */
  | { status: 'missing' }
  /** Written by a newer version of the app. Left untouched. */
  | { status: 'newer'; version: number }
  /** Damaged or not an invoice. Left untouched. */
  | { status: 'invalid'; issues: string[] }

/** The invoice failed validation, so it was not written. A bug, not a user error. */
export class InvalidInvoiceError extends Error {
  readonly issues: string[]
  constructor(issues: string[]) {
    super(`Invoice failed validation: ${issues.slice(0, 3).join('; ')}`)
    this.name = 'InvalidInvoiceError'
    this.issues = issues
  }
}

/**
 * A plain, validated copy. Taken synchronously, so later edits cannot change what is
 * written, and Vue's reactive proxies never reach IndexedDB (they cannot be cloned).
 */
function storable(invoice: Invoice): Invoice {
  const result = parseInvoice(invoice)
  if (!result.ok) throw new InvalidInvoiceError(result.issues)
  return result.invoice
}

function toStoredInvoice(raw: unknown): StoredInvoice {
  if (raw === undefined) return { status: 'missing' }
  const read = readStoredInvoice(raw)
  if (read.ok) return { status: 'found', invoice: read.invoice, migrated: read.migrated }
  if (read.reason === 'newer') return { status: 'newer', version: read.version }
  return { status: 'invalid', issues: read.issues }
}

export interface InvoiceRepository {
  get(id: string): Promise<StoredInvoice>
  put(invoice: Invoice): Promise<void>
  delete(id: string): Promise<void>
  /** Ids of every stored invoice. */
  list(): Promise<string[]>
}

export const invoiceRepository: InvoiceRepository = {
  async get(id) {
    const db = await connect()
    return toStoredInvoice(await db.get('invoices', id))
  },

  async put(invoice) {
    const record = storable(invoice)
    const db = await connect()
    await db.put('invoices', record)
  },

  async delete(id) {
    const db = await connect()
    await db.delete('invoices', id)
  },

  async list() {
    const db = await connect()
    return db.getAllKeys('invoices')
  },
}

/** The invoice the app was last working on, or 'missing' on a first visit. */
export async function loadCurrentInvoice(): Promise<StoredInvoice> {
  const id = await getMeta('currentInvoiceId')
  if (id === null) return { status: 'missing' }
  return invoiceRepository.get(id)
}

/** Saves the invoice and makes it the current one, in a single transaction. */
export async function saveCurrentInvoice(invoice: Invoice): Promise<void> {
  const record = storable(invoice)
  const db = await connect()
  const tx = db.transaction(['invoices', 'meta'], 'readwrite')
  await Promise.all([
    tx.objectStore('invoices').put(record),
    tx.objectStore('meta').put(record.id, 'currentInvoiceId'),
    tx.done,
  ])
}

/**
 * Deletes an invoice unless it is the current one, which the app opens to. Used after
 * New (PLAN.md §5.3): the replaced invoice goes once its undo window has closed and the
 * new one has been saved; after an undo, the invoice New started goes. Returns whether
 * it was deleted.
 */
export async function deleteUnlessCurrent(id: string): Promise<boolean> {
  const db = await connect()
  const tx = db.transaction(['invoices', 'meta'], 'readwrite')
  const current = await tx.objectStore('meta').get('currentInvoiceId')
  if (current === id) {
    await tx.done
    return false
  }
  await Promise.all([tx.objectStore('invoices').delete(id), tx.done])
  return true
}

/**
 * Deletes readable invoices other than the current one: a previous invoice whose page
 * closed before New's undo window did. v1 keeps one record (PLAN.md §5.4). A record
 * that cannot be read, damaged or from a newer version, is never deleted, and nothing
 * is deleted while there is no current invoice to keep. Returns how many were deleted.
 */
export async function deleteStrayInvoices(): Promise<number> {
  const db = await connect()
  const tx = db.transaction(['invoices', 'meta'], 'readwrite')
  const [current, records] = await Promise.all([
    tx.objectStore('meta').get('currentInvoiceId'),
    tx.objectStore('invoices').getAll(),
  ])
  if (typeof current !== 'string') {
    await tx.done
    return 0
  }
  const stray = records.flatMap((record) => {
    const read = readStoredInvoice(record)
    return read.ok && read.invoice.id !== current ? [read.invoice.id] : []
  })
  await Promise.all([...stray.map((id) => tx.objectStore('invoices').delete(id)), tx.done])
  return stray.length
}
