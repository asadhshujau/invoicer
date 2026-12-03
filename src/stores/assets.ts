import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'
import { newId } from '@/domain/ids'
import type { PreparedImage } from '@/domain/images'
import { assetRepository, deleteUnusedAssets } from '@/storage/assetRepository'

/**
 * The images the invoice shows (logos, signature), held in memory with an object URL
 * each. The invoice store decides when an image is used; this store loads, stores and
 * releases them, and clears unused ones out of storage.
 *
 * Images are kept in memory as well as in storage, so they still show when storage
 * cannot be used (PLAN.md §5.3) and an undo can put a removed one back.
 */

export interface LoadedImage extends PreparedImage {
  id: string
  /** An object URL for the Blob, revoked when the image is released. */
  url: string
}

/** An image taken out of use, kept so it can be put back. */
export type HeldImage = Omit<LoadedImage, 'url'>

export const useAssetsStore = defineStore('assets', () => {
  const images = shallowReactive(new Map<string, LoadedImage>())
  /** Stored, but not yet picked up by the invoice: never swept. */
  const pending = new Set<string>()
  let sweeping: Promise<void> = Promise.resolve()

  function register(image: HeldImage): void {
    const existing = images.get(image.id)
    if (existing) URL.revokeObjectURL(existing.url)
    images.set(image.id, { ...image, url: URL.createObjectURL(image.blob) })
  }

  /**
   * Reads the given images from storage. Returns the ids that have no usable image,
   * missing or damaged, so the invoice can stop referring to them. A storage failure
   * rejects instead: the images may well be there.
   */
  async function load(ids: readonly string[]): Promise<string[]> {
    const missing: string[] = []
    for (const id of ids) {
      if (images.has(id)) continue
      const stored = await assetRepository.get(id)
      if (stored) register(stored)
      else missing.push(id)
    }
    return missing
  }

  function get(id: string | null | undefined): LoadedImage | null {
    return (id && images.get(id)) || null
  }

  /**
   * Stores an image (when `persist`) and keeps it in memory, then calls `attach` with
   * its id so the invoice can refer to it. Until `attach` returns, the image is safe
   * from sweep(). Rejects, attaching nothing, if storing fails.
   * Pass a held image to put a removed one back under its own id.
   */
  async function add(
    image: PreparedImage | HeldImage,
    options: { persist: boolean; attach: (id: string) => void },
  ): Promise<string> {
    const held: HeldImage = { id: 'id' in image ? image.id : newId(), ...image }
    pending.add(held.id)
    try {
      if (options.persist) {
        await assetRepository.put({
          id: held.id,
          blob: held.blob,
          mime: held.mime,
          width: held.width,
          height: held.height,
        })
      }
      register(held)
      options.attach(held.id)
      return held.id
    } finally {
      pending.delete(held.id)
    }
  }

  /**
   * Puts held images back, for undoing New: each is in memory as soon as this is called,
   * so the invoice can refer to them straight away, and the caller should do so before
   * awaiting. With `persist`, any that are no longer stored are stored again (another
   * tab may have cleared them). Rejects if storing fails; they stay in memory.
   * `show: false` only stores them, for an invoice that is not open (an import, an undone
   * delete).
   */
  async function restore(
    held: readonly HeldImage[],
    options: { persist: boolean; show?: boolean },
  ): Promise<void> {
    if (options.show !== false) for (const image of held) if (!images.has(image.id)) register(image)
    if (!options.persist) return
    for (const image of held) {
      if (await assetRepository.get(image.id)) continue
      await assetRepository.put({
        id: image.id,
        blob: image.blob,
        mime: image.mime,
        width: image.width,
        height: image.height,
      })
    }
  }

  /**
   * Reads stored images without showing them, to keep for an undo: the images of an
   * invoice that is not open, as it is deleted. Ones that are missing are left out.
   */
  async function read(ids: readonly string[]): Promise<HeldImage[]> {
    const found: HeldImage[] = []
    for (const id of new Set(ids)) {
      const shown = hold(id)
      const stored = shown ?? (await assetRepository.get(id))
      if (stored) found.push(stored)
    }
    return found
  }

  /** The image without its URL, to keep for an undo after it is released. */
  function hold(id: string): HeldImage | null {
    const image = images.get(id)
    if (!image) return null
    return { id, blob: image.blob, mime: image.mime, width: image.width, height: image.height }
  }

  /** Drops an image from memory and revokes its URL. */
  function release(id: string): void {
    const image = images.get(id)
    if (!image) return
    images.delete(id)
    URL.revokeObjectURL(image.url)
  }

  /**
   * Deletes stored images that no invoice uses (see deleteUnusedAssets). `inUse` gives
   * the ids the invoice in memory refers to. `first` runs before, in the same queue: work
   * that can leave images unused, such as deleting an invoice record. Runs one at a time.
   * A failure is logged and left for the next sweep: nothing the person has is lost by it.
   */
  function sweep(inUse: () => Iterable<string>, first?: () => Promise<unknown>): Promise<void> {
    sweeping = sweeping.then(async () => {
      try {
        await first?.()
        await deleteUnusedAssets(() => [...inUse(), ...pending])
      } catch (error) {
        console.error('Clearing unused images failed', error)
      }
    })
    return sweeping
  }

  /** Resolves once any sweep under way has finished. */
  function idle(): Promise<void> {
    return sweeping
  }

  return { images, load, get, hold, read, add, restore, release, sweep, idle }
})
