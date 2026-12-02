import { describe, expect, it } from 'vitest'
import {
  checkImageDimensions,
  checkImageFile,
  dropClientLogo,
  dropMissingImages,
  IMAGE_LIMITS,
  isImageMime,
  referencedAssetIds,
  scaledSize,
  sniffImageType,
} from './images'
import { invoiceWith } from './test-fixtures'

const bytes = (...values: number[]) => new Uint8Array(values)
const text = (value: string) => new TextEncoder().encode(value)

describe('sniffImageType', () => {
  it('recognises PNG, JPEG and WebP by their signatures', () => {
    expect(sniffImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe(
      'image/png',
    )
    expect(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg')
    expect(
      sniffImageType(bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 0x56)),
    ).toBe('image/webp')
  })

  it('does not take any RIFF file for WebP', () => {
    // A WAV file.
    expect(
      sniffImageType(bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45)),
    ).toBeNull()
  })

  it('recognises SVG with or without a declaration, comments, doctype or BOM', () => {
    expect(sniffImageType(text('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe(
      'image/svg+xml',
    )
    expect(
      sniffImageType(
        text(
          '\uFEFF  <?xml version="1.0"?>\n<!-- logo -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x.dtd">\n<svg>',
        ),
      ),
    ).toBe('image/svg+xml')
  })

  it('refuses other files', () => {
    expect(sniffImageType(text('GIF89a'))).toBeNull()
    expect(sniffImageType(text('<html><svg></svg></html>'))).toBeNull()
    expect(sniffImageType(text('<svgfoo>'))).toBeNull()
    expect(sniffImageType(text('%PDF-1.7'))).toBeNull()
    expect(sniffImageType(new Uint8Array())).toBeNull()
    // HEIC, as some phones save photos.
    expect(
      sniffImageType(bytes(0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63)),
    ).toBeNull()
  })
})

describe('checkImageFile', () => {
  it('accepts a supported image up to 5 MB', () => {
    expect(checkImageFile({ size: IMAGE_LIMITS.maxBytes }, 'image/png')).toBeNull()
  })

  it('refuses an unsupported type before anything else', () => {
    expect(checkImageFile({ size: IMAGE_LIMITS.maxBytes + 1 }, null)).toBe('unsupportedType')
  })

  it('refuses a file over 5 MB', () => {
    expect(checkImageFile({ size: IMAGE_LIMITS.maxBytes + 1 }, 'image/jpeg')).toBe('tooLarge')
  })
})

describe('checkImageDimensions', () => {
  it('accepts up to the pixel limit', () => {
    expect(checkImageDimensions(10_000, 5_000)).toBeNull()
  })

  it('refuses more pixels than a phone can safely decode', () => {
    expect(checkImageDimensions(10_000, 5_001)).toBe('tooManyPixels')
  })

  it('treats an image with no size as unreadable', () => {
    expect(checkImageDimensions(0, 100)).toBe('unreadable')
    expect(checkImageDimensions(100, Number.NaN)).toBe('unreadable')
  })
})

describe('scaledSize', () => {
  it('leaves an image that fits alone', () => {
    expect(scaledSize(800, 600)).toEqual({ width: 800, height: 600 })
    expect(scaledSize(32, 32)).toEqual({ width: 32, height: 32 })
  })

  it('scales the longest side down to 800 px, keeping proportions', () => {
    expect(scaledSize(4000, 3000)).toEqual({ width: 800, height: 600 })
    expect(scaledSize(1000, 3000)).toEqual({ width: 267, height: 800 })
  })

  it('never makes a side 0 px', () => {
    expect(scaledSize(10_000, 2)).toEqual({ width: 800, height: 1 })
  })
})

describe('isImageMime', () => {
  it('knows the four accepted types', () => {
    expect(isImageMime('image/svg+xml')).toBe(true)
    expect(isImageMime('image/gif')).toBe(false)
  })
})

describe('referencedAssetIds', () => {
  it('is empty for a blank invoice', () => {
    expect(referencedAssetIds(invoiceWith())).toEqual([])
  })

  it('lists both logos and the signature once each', () => {
    const invoice = invoiceWith()
    invoice.from.logoAssetId = 'a'
    invoice.to.logoAssetId = 'b'
    invoice.signature = { assetId: 'a', signerName: '' }
    expect(referencedAssetIds(invoice)).toEqual(['a', 'b'])
  })
})

describe('dropClientLogo', () => {
  it('clears a client logo and leaves the seller alone', () => {
    const invoice = invoiceWith()
    invoice.from.logoAssetId = 'mine'
    invoice.to.logoAssetId = 'theirs'
    expect(dropClientLogo(invoice)).toBe(true)
    expect(invoice.to.logoAssetId).toBeNull()
    expect(invoice.from.logoAssetId).toBe('mine')
    expect(dropClientLogo(invoice)).toBe(false)
  })
})

describe('dropMissingImages', () => {
  it('clears references to missing images and keeps the rest', () => {
    const invoice = invoiceWith()
    invoice.from.logoAssetId = 'gone'
    invoice.to.logoAssetId = 'here'
    invoice.signature = { assetId: 'gone-too', signerName: 'A. Manager' }
    expect(dropMissingImages(invoice, new Set(['gone', 'gone-too']))).toBe(true)
    expect(invoice.from.logoAssetId).toBeNull()
    expect(invoice.to.logoAssetId).toBe('here')
    expect(invoice.signature).toBeNull()
  })

  it('reports no change when nothing is missing', () => {
    const invoice = invoiceWith()
    invoice.from.logoAssetId = 'here'
    expect(dropMissingImages(invoice, new Set(['other']))).toBe(false)
    expect(invoice.from.logoAssetId).toBe('here')
  })
})
