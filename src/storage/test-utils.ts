// Helpers for tests that touch storage. Not imported by the app.
import { IDBFactory } from 'fake-indexeddb'
import { vi } from 'vitest'
import { referencedAssetIds } from '@/domain/images'
import type { Invoice } from '@/domain/invoice'
import { connect, disconnect, type StoredAsset } from './db'

/** An empty in-memory IndexedDB, as on a first visit. */
export async function useFreshDatabase(): Promise<void> {
  await disconnect()
  vi.stubGlobal('indexedDB', new IDBFactory())
}

/** A small stored image. */
export function testAsset(id: string, overrides: Partial<StoredAsset> = {}): StoredAsset {
  return {
    id,
    blob: new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }),
    mime: 'image/png',
    width: 40,
    height: 20,
    ...overrides,
  }
}

/** Writes a raw image record, bypassing validation. */
export async function putRawAsset(record: unknown): Promise<void> {
  const db = await connect()
  await db.put('assets', record as StoredAsset)
}

/** Ids of every stored image, sorted. */
export async function storedAssetIds(): Promise<string[]> {
  const db = await connect()
  return (await db.getAllKeys('assets')).sort()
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

/** Stores an invoice as the current one, with a small image for every image it uses. */
export async function putInvoiceWithImages(invoice: Invoice): Promise<void> {
  await putRawInvoice(structuredClone(invoice))
  for (const id of referencedAssetIds(invoice)) await putRawAsset(testAsset(id))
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
