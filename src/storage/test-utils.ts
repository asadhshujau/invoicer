// Helpers for tests that touch storage. Not imported by the app.
import { IDBFactory } from 'fake-indexeddb'
import { vi } from 'vitest'
import { connect, disconnect } from './db'

/** An empty in-memory IndexedDB, as on a first visit. */
export async function useFreshDatabase(): Promise<void> {
  await disconnect()
  vi.stubGlobal('indexedDB', new IDBFactory())
}

/** Closes the connection so the next read opens the database again, as after a reload. */
export async function simulateReload(): Promise<void> {
  await disconnect()
}

/** Writes a raw record, bypassing validation, to stand for whatever a browser holds. */
export async function putRawInvoice(record: unknown, makeCurrent = true): Promise<void> {
  const db = await connect()
  await db.put('invoices', record)
  if (makeCurrent && typeof record === 'object' && record !== null && 'id' in record) {
    await db.put('meta', record.id, 'currentInvoiceId')
  }
}

export async function getRawInvoice(id: string): Promise<unknown> {
  const db = await connect()
  return db.get('invoices', id)
}

/** Makes IndexedDB unusable, as in some private modes. */
export async function makeStorageUnavailable(): Promise<void> {
  await disconnect()
  vi.stubGlobal('indexedDB', undefined)
}
