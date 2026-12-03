import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { SavedClient } from '@/domain/clients'
import type { ImageMime } from '@/domain/images'
import type { SavedItem } from '@/domain/savedItems'

/**
 * The IndexedDB database (PLAN.md §5.3). Opening it is the only place a schema change
 * happens: bump DB_VERSION and add an `oldVersion < n` block to `upgrade`, never edit
 * an existing block.
 */

export const DB_NAME = 'invoicer'
export const DB_VERSION = 1

/** Long enough for a slow phone; short enough that the app never waits forever. */
const OPEN_TIMEOUT_MS = 5000

export interface MetaValues {
  currentInvoiceId: string
  lastInvoiceNumber: string
  printHintSeen: boolean
  /** Saved clients (PLAN.md §4.12), alphabetical. */
  savedClients: SavedClient[]
  /** Saved items (PLAN.md §4.13), alphabetical. */
  savedItems: SavedItem[]
}
export type MetaKey = keyof MetaValues

/** An image Blob for a logo or signature (PLAN.md §5.2). */
export interface StoredAsset {
  id: string
  blob: Blob
  mime: ImageMime
  width: number
  height: number
}

export interface InvoicerSchema extends DBSchema {
  /** Records are `unknown` until validated and migrated in invoiceRepository. */
  invoices: { key: string; value: unknown }
  assets: { key: string; value: StoredAsset }
  meta: { key: MetaKey; value: unknown }
}

export type InvoicerDb = IDBPDatabase<InvoicerSchema>

/** IndexedDB is missing, refused (some private modes) or did not answer in time. */
export class StorageUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'StorageUnavailableError'
  }
}

let connection: Promise<InvoicerDb> | null = null

/** The shared connection, opened on first use. A failed attempt is retried next call. */
export function connect(): Promise<InvoicerDb> {
  connection ??= open().catch((error: unknown) => {
    connection = null
    throw error
  })
  return connection
}

/** Closes the connection; the next call to connect() opens a new one. */
export async function disconnect(): Promise<void> {
  const current = connection
  connection = null
  if (!current) return
  try {
    ;(await current).close()
  } catch {
    // It never opened, so there is nothing to close.
  }
}

async function open(): Promise<InvoicerDb> {
  if (typeof indexedDB === 'undefined') {
    throw new StorageUnavailableError('IndexedDB is not available in this browser')
  }

  let opening: Promise<InvoicerDb>
  try {
    opening = openDB<InvoicerSchema>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore('invoices', { keyPath: 'id' })
          db.createObjectStore('assets', { keyPath: 'id' })
          db.createObjectStore('meta')
        }
      },
      // Another tab is upgrading the database: let it, and reconnect on the next call.
      blocking() {
        void disconnect()
      },
      terminated() {
        connection = null
      },
    })
  } catch (error) {
    throw new StorageUnavailableError('IndexedDB refused to open', { cause: error })
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new StorageUnavailableError('IndexedDB did not open in time')),
      OPEN_TIMEOUT_MS,
    )
  })

  try {
    return await Promise.race([opening, timeout])
  } catch (error) {
    // If it opens after giving up, close it rather than leave it hanging.
    opening.then((db) => db.close()).catch(() => undefined)
    if (error instanceof StorageUnavailableError) throw error
    throw new StorageUnavailableError('IndexedDB refused to open', { cause: error })
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Asks the browser not to clear the app's data when space runs low (PLAN.md §4.11).
 * Chrome decides silently; Firefox may ask the person, so call it after they have
 * started working rather than on load. Resolves false where it is not supported.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
