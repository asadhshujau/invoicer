import * as v from 'valibot'
import { IMAGE_MIME_TYPES, referencedAssetIds } from '@/domain/images'
import { readStoredInvoice } from '@/domain/migrations'
import { connect, type StoredAsset } from './db'

/**
 * Logo and signature images, stored as Blobs by id (PLAN.md §5.3). Records are checked
 * on the way in and out, so the store never sees a malformed image.
 */

const size = v.pipe(v.number(), v.safeInteger(), v.minValue(1))

const AssetSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1), v.maxLength(100)),
  // Looked up when checked, not when this module loads, so a stand-in in tests applies.
  blob: v.custom<Blob>((value) => value instanceof Blob, 'Expected a Blob'),
  mime: v.picklist(IMAGE_MIME_TYPES),
  width: size,
  height: size,
}) satisfies v.GenericSchema<unknown, StoredAsset>

/** The asset failed validation, so it was not written. A bug, not a user error. */
export class InvalidAssetError extends Error {
  constructor() {
    super('Image failed validation')
    this.name = 'InvalidAssetError'
  }
}

function validAsset(input: unknown): StoredAsset | null {
  const result = v.safeParse(AssetSchema, input)
  return result.success ? result.output : null
}

export const assetRepository = {
  /** The image, or null when there is none with that id or the record is damaged. */
  async get(id: string): Promise<StoredAsset | null> {
    const db = await connect()
    return validAsset(await db.get('assets', id))
  },

  async put(asset: StoredAsset): Promise<void> {
    const record = validAsset(asset)
    if (!record) throw new InvalidAssetError()
    const db = await connect()
    await db.put('assets', { ...record })
  },

  async delete(id: string): Promise<void> {
    const db = await connect()
    await db.delete('assets', id)
  },

  async list(): Promise<string[]> {
    const db = await connect()
    return db.getAllKeys('assets')
  },
}

/**
 * Deletes every image no stored invoice refers to, apart from those `keep` returns:
 * the images of the invoice in memory, and any being added right now. Returns how many
 * were deleted.
 *
 * If any stored invoice cannot be read (damaged, or from a newer version), nothing is
 * deleted, because its images cannot be told apart from unused ones.
 *
 * `keep` is called inside the transaction, just before deleting, so an image that was
 * stored and picked up by the invoice while this was reading is never lost.
 */
export async function deleteUnusedAssets(keep: () => Iterable<string>): Promise<number> {
  const db = await connect()
  const tx = db.transaction(['invoices', 'assets'], 'readwrite')
  const [records, assetIds] = await Promise.all([
    tx.objectStore('invoices').getAll(),
    tx.objectStore('assets').getAllKeys(),
  ])

  const used = new Set<string>()
  for (const record of records) {
    const read = readStoredInvoice(record)
    if (!read.ok) {
      await tx.done
      return 0
    }
    referencedAssetIds(read.invoice).forEach((id) => used.add(id))
  }
  for (const id of keep()) used.add(id)

  const unused = assetIds.filter((id) => !used.has(id))
  await Promise.all([...unused.map((id) => tx.objectStore('assets').delete(id)), tx.done])
  return unused.length
}
