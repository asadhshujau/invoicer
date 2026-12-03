import * as v from 'valibot'
import { clientDetails, SavedClientsSchema, type ClientDetails, type SavedClient } from './clients'
import { newId } from './ids'
import {
  dropClientLogo,
  dropMissingImages,
  IMAGE_LIMITS,
  referencedAssetIds,
  sniffImageType,
} from './images'
import type { ImageMime } from './images'
import type { Invoice } from './invoice'
import { SCHEMA_VERSION } from './invoice'
import { readStoredInvoice } from './migrations'
import { itemDetails, SavedItemsSchema, type ItemDetails, type SavedItem } from './savedItems'

/**
 * The backup file (PLAN.md §4.10, §5.3): one JSON file holding the invoice, its images,
 * the saved clients (§4.12) and the saved items (§4.13).
 *
 *   { app: 'invoicer', schemaVersion, invoice, assets: [{ id, mime, dataUrl }], clients, items }
 *
 * `clients` and `items` were added after v1 and are optional when read: a backup made
 * before them has none. An older copy of the app ignores them.
 *
 * Reading one checks it as strictly as a stored record: the invoice goes through the
 * same migrations and validation, and each image is checked by its bytes, not by the
 * type the file claims.
 */

export const BACKUP_APP = 'invoicer'

export interface BackupAsset {
  id: string
  mime: ImageMime
  dataUrl: string
}

export interface BackupFile {
  app: typeof BACKUP_APP
  schemaVersion: number
  invoice: Invoice
  assets: BackupAsset[]
  clients: SavedClient[]
  items: SavedItem[]
}

/** An image's bytes, as stored or as read from a backup. */
export interface ImageBytes {
  id: string
  mime: ImageMime
  bytes: Uint8Array
}

/** The largest backup file read: the invoice's text plus three images at their limit. */
export const MAX_BACKUP_BYTES = 30 * 1024 * 1024

// ---------------------------------------------------------------------------------------
// Base64, by hand in chunks: btoa takes a string of bytes, and spreading a large array
// into String.fromCharCode at once overflows the call stack.

const CHUNK = 0x8000

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

export function base64ToBytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

const DATA_URL = /^data:([a-z+/.-]+);base64,([A-Za-z0-9+/]*={0,2})$/

/** The bytes of a `data:<type>;base64,…` URL, or null for anything else. */
export function dataUrlBytes(url: string): Uint8Array | null {
  const match = DATA_URL.exec(url)
  return match?.[2] === undefined ? null : base64ToBytes(match[2])
}

// ---------------------------------------------------------------------------------------

/** The saved lists a backup carries along with the invoice. */
export interface SavedLists {
  clients?: readonly SavedClient[]
  items?: readonly SavedItem[]
}

/** The backup of an invoice, with the images it uses, and the saved clients and items. */
export function buildBackup(
  invoice: Invoice,
  images: readonly ImageBytes[],
  { clients = [], items = [] }: SavedLists = {},
): BackupFile {
  const used = new Set(referencedAssetIds(invoice))
  return {
    app: BACKUP_APP,
    schemaVersion: invoice.schemaVersion,
    invoice,
    assets: images
      .filter((image) => used.has(image.id))
      .map((image) => ({
        id: image.id,
        mime: image.mime,
        dataUrl: `data:${image.mime};base64,${bytesToBase64(image.bytes)}`,
      })),
    clients: clients.map((client) => ({ ...client })),
    items: items.map((item) => ({ ...item })),
  }
}

/** Why a file cannot be imported, for a plain-language message. */
export type BackupProblem = 'tooLarge' | 'notBackup' | 'newer' | 'damaged'

export type ParsedBackup =
  | {
      ok: true
      invoice: Invoice
      images: ImageBytes[]
      /** Images the invoice used that were missing or unreadable, now left off it. */
      skippedImages: number
      /** The saved clients in the file, if any. */
      clients: ClientDetails[]
      /** The saved items in the file, if any. */
      items: ItemDetails[]
    }
  | { ok: false; problem: BackupProblem }

const BackupSchema = v.object({
  app: v.literal(BACKUP_APP),
  schemaVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  invoice: v.unknown(),
  assets: v.pipe(
    v.array(
      v.object({
        id: v.pipe(v.string(), v.minLength(1), v.maxLength(100)),
        mime: v.string(),
        dataUrl: v.pipe(v.string(), v.maxLength(Math.ceil((IMAGE_LIMITS.maxBytes * 4) / 3) + 100)),
      }),
    ),
    v.maxLength(10),
  ),
  clients: v.optional(SavedClientsSchema),
  items: v.optional(SavedItemsSchema),
})

/**
 * Reads a backup file's text. An image that is missing, not one of the accepted types or
 * over the size limit is left off the invoice and counted in `skippedImages`; the rest
 * of the invoice is still imported. Anything else wrong refuses the whole file.
 */
export function parseBackup(text: string): ParsedBackup {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, problem: 'tooLarge' }
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, problem: 'notBackup' }
  }
  const file = v.safeParse(BackupSchema, json)
  if (!file.success) return { ok: false, problem: 'notBackup' }
  if (file.output.schemaVersion > SCHEMA_VERSION) return { ok: false, problem: 'newer' }

  const read = readStoredInvoice(file.output.invoice)
  if (!read.ok) return { ok: false, problem: read.reason === 'newer' ? 'newer' : 'damaged' }
  const invoice = read.invoice
  // A backup from when the client could have a logo: it is left out, quietly, as on load.
  dropClientLogo(invoice)

  const images: ImageBytes[] = []
  for (const id of referencedAssetIds(invoice)) {
    const asset = file.output.assets.find((candidate) => candidate.id === id)
    const bytes = asset ? dataUrlBytes(asset.dataUrl) : null
    const mime = bytes && bytes.length <= IMAGE_LIMITS.maxBytes ? sniffImageType(bytes) : null
    if (bytes && mime) images.push({ id, mime, bytes })
  }
  const missing = new Set(referencedAssetIds(invoice))
  for (const image of images) missing.delete(image.id)
  dropMissingImages(invoice, missing)
  const clients = (file.output.clients ?? []).map(clientDetails)
  const items = (file.output.items ?? []).map(itemDetails)
  return { ok: true, invoice, images, skippedImages: missing.size, clients, items }
}

/**
 * The invoice and images under new ids, so an import never collides with what is
 * stored, even when the same backup is imported twice.
 */
export function withNewIds<T extends { id: string }>(
  invoice: Invoice,
  images: readonly T[],
): { invoice: Invoice; images: T[] } {
  const ids = new Map(images.map((image) => [image.id, newId()]))
  const rename = (id: string | null) => (id === null ? null : (ids.get(id) ?? id))
  const renamed: Invoice = {
    ...invoice,
    id: newId(),
    from: { ...invoice.from, logoAssetId: rename(invoice.from.logoAssetId) },
    to: { ...invoice.to, logoAssetId: rename(invoice.to.logoAssetId) },
    signature: invoice.signature && {
      ...invoice.signature,
      assetId: rename(invoice.signature.assetId) ?? invoice.signature.assetId,
    },
  }
  return {
    invoice: renamed,
    images: images.map((image) => ({ ...image, id: ids.get(image.id) ?? image.id })),
  }
}
