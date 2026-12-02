import type { Invoice } from './invoice'

/**
 * The rules for logo and signature images (PLAN.md §4.4). The browser work of decoding
 * and downscaling is in composables/useImageFile; what is accepted, and at what size,
 * is decided here.
 */

export const IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'] as const
export type ImageMime = (typeof IMAGE_MIME_TYPES)[number]

export const IMAGE_LIMITS = {
  /** The largest file accepted: 5 MB. */
  maxBytes: 5 * 1024 * 1024,
  /** Raster images are stored at most this many pixels on the longest side. */
  maxEdge: 800,
  /**
   * The largest raster image decoded: 50 megapixels, which covers a phone camera's
   * full-resolution photo. Decoding much more could exhaust a phone's memory.
   */
  maxSourcePixels: 50_000_000,
} as const

/** An image ready to store: checked, and downscaled if it was large. */
export interface PreparedImage {
  blob: Blob
  mime: ImageMime
  width: number
  height: number
}

/** What came of storing a prepared image. */
export type ImageSaveResult = 'ok' | 'storageFull' | 'failed'

/** Why a file cannot be used as an image. */
export type ImageProblem = 'unsupportedType' | 'tooLarge' | 'tooManyPixels' | 'unreadable'

export function isImageMime(value: string): value is ImageMime {
  return (IMAGE_MIME_TYPES as readonly string[]).includes(value)
}

export function isVectorMime(mime: ImageMime): boolean {
  return mime === 'image/svg+xml'
}

/** How many leading bytes sniffImageType needs to see. */
export const SNIFF_BYTES = 1024

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte)
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG = [0xff, 0xd8, 0xff]
const RIFF = [0x52, 0x49, 0x46, 0x46]
const WEBP = [0x57, 0x45, 0x42, 0x50]

/**
 * The image type from a file's first bytes. The name and the type the browser reports
 * are not trusted: a phone gallery can give a file with no type, or the wrong one.
 * Returns null for anything that is not PNG, JPEG, WebP or SVG.
 */
export function sniffImageType(bytes: Uint8Array): ImageMime | null {
  if (startsWith(bytes, PNG)) return 'image/png'
  if (startsWith(bytes, JPEG)) return 'image/jpeg'
  if (startsWith(bytes, RIFF) && startsWith(bytes, WEBP, 8)) return 'image/webp'
  return looksLikeSvg(bytes) ? 'image/svg+xml' : null
}

/**
 * SVG is text: an optional byte-order mark, an XML declaration, comments or a doctype,
 * then an <svg> element. Only the start of the file is looked at.
 */
function looksLikeSvg(bytes: Uint8Array): boolean {
  const head = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, SNIFF_BYTES))
    .replace(/^\uFEFF/, '')
  let rest = head.trimStart()
  // Skip what may come before the root element.
  for (;;) {
    const skipped = rest
      .replace(/^<\?xml[\s\S]*?\?>/, '')
      .replace(/^<!--[\s\S]*?-->/, '')
      .replace(/^<!DOCTYPE[^>[]*(\[[\s\S]*?\])?\s*>/i, '')
      .trimStart()
    if (skipped === rest) break
    rest = skipped
  }
  return /^<svg[\s>]/.test(rest)
}

/** A problem with the file itself, before it is decoded. */
export function checkImageFile(
  file: { size: number },
  mime: ImageMime | null,
): ImageProblem | null {
  if (mime === null) return 'unsupportedType'
  if (file.size > IMAGE_LIMITS.maxBytes) return 'tooLarge'
  return null
}

/** A problem with the decoded size of a raster image. */
export function checkImageDimensions(width: number, height: number): ImageProblem | null {
  if (!(width > 0) || !(height > 0)) return 'unreadable'
  if (width * height > IMAGE_LIMITS.maxSourcePixels) return 'tooManyPixels'
  return null
}

/**
 * The size to store a raster image at: unchanged when it fits within `maxEdge`,
 * otherwise scaled down to fit, keeping its proportions. Never smaller than 1 px.
 */
export function scaledSize(
  width: number,
  height: number,
  maxEdge: number = IMAGE_LIMITS.maxEdge,
): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= maxEdge) return { width, height }
  const scale = maxEdge / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/** Every image the invoice refers to: both logos and the signature. */
export function referencedAssetIds(invoice: Invoice): string[] {
  const ids = [invoice.from.logoAssetId, invoice.to.logoAssetId, invoice.signature?.assetId]
  return [...new Set(ids.filter((id): id is string => typeof id === 'string'))]
}

/**
 * Clears a client logo (PLAN.md §4.4): only the seller has one. The stored shape keeps
 * the field, so invoices saved when the client could have a logo still read; this drops
 * such a logo when one is opened or imported, and its image is then deleted like any
 * other no longer used. Changes `invoice` in place; returns whether anything changed.
 */
export function dropClientLogo(invoice: Invoice): boolean {
  if (invoice.to.logoAssetId === null) return false
  invoice.to.logoAssetId = null
  return true
}

/**
 * Stops the invoice referring to images that cannot be found. A signature without its
 * image goes altogether. Changes `invoice` in place; returns whether anything changed.
 */
export function dropMissingImages(invoice: Invoice, missing: ReadonlySet<string>): boolean {
  let changed = false
  for (const party of [invoice.from, invoice.to]) {
    if (party.logoAssetId !== null && missing.has(party.logoAssetId)) {
      party.logoAssetId = null
      changed = true
    }
  }
  if (invoice.signature && missing.has(invoice.signature.assetId)) {
    invoice.signature = null
    changed = true
  }
  return changed
}
