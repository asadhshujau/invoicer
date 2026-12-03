import { describe, expect, it } from 'vitest'
import {
  base64ToBytes,
  buildBackup,
  bytesToBase64,
  dataUrlBytes,
  MAX_BACKUP_BYTES,
  parseBackup,
  withNewIds,
  type ImageBytes,
} from './backup'
import { backupFileName } from './fileName'
import { INVOICE_V1 } from './fixtures/invoice-v1'
import { fullInvoice } from './test-fixtures'

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])

function withImages() {
  const invoice = fullInvoice()
  const images: ImageBytes[] = [
    { id: invoice.from.logoAssetId ?? '', mime: 'image/png', bytes: PNG },
    { id: invoice.signature?.assetId ?? '', mime: 'image/png', bytes: PNG },
  ]
  return { invoice, images }
}

function roundTrip(file: unknown) {
  return parseBackup(JSON.stringify(file))
}

describe('base64', () => {
  it('round-trips bytes, including a buffer larger than one chunk', () => {
    const large = new Uint8Array(100_000).map((_, i) => i % 256)
    expect(base64ToBytes(bytesToBase64(large))).toEqual(large)
    expect(bytesToBase64(new Uint8Array([104, 105]))).toBe('aGk=')
  })

  it('reads only base64 data URLs', () => {
    expect(dataUrlBytes('data:image/png;base64,aGk=')).toEqual(new Uint8Array([104, 105]))
    expect(dataUrlBytes('data:image/png,hi')).toBeNull()
    expect(dataUrlBytes('https://example.com/logo.png')).toBeNull()
  })
})

describe('backup files', () => {
  it('round-trips an invoice with its images', () => {
    const { invoice, images } = withImages()
    const file = buildBackup(invoice, images)
    expect(file).toMatchObject({ app: 'invoicer', schemaVersion: 1 })
    expect(file.assets).toHaveLength(2)

    const read = roundTrip(file)
    expect(read).toEqual({ ok: true, invoice, images, skippedImages: 0, clients: [], items: [] })
  })

  it('leaves out images the invoice does not use', () => {
    const { invoice, images } = withImages()
    const stray: ImageBytes = { id: 'stray', mime: 'image/png', bytes: PNG }
    expect(buildBackup(invoice, [...images, stray]).assets.map((a) => a.id)).not.toContain('stray')
  })

  it('carries the saved clients, without their ids', () => {
    const { invoice, images } = withImages()
    const shop = {
      id: 'c1',
      name: 'Book Corner',
      address: 'Majeedhee Magu\nMalé',
      tin: '',
      email: '',
      phone: '7771234',
    }
    const file = buildBackup(invoice, images, { clients: [shop] })
    expect(file.clients).toEqual([shop])
    const read = roundTrip(file)
    expect(read.ok && read.clients).toEqual([
      {
        name: 'Book Corner',
        address: 'Majeedhee Magu\nMalé',
        tin: '',
        email: '',
        phone: '7771234',
      },
    ])
  })

  it('carries the saved items, without their ids', () => {
    const { invoice, images } = withImages()
    const book = {
      id: 'i1',
      description: 'Grade 5 maths workbook',
      details: '',
      unitPriceMinor: 12_500,
      gstTreatment: 'zeroRated' as const,
      currency: 'MVR' as const,
    }
    const file = buildBackup(invoice, images, { items: [book] })
    expect(file.items).toEqual([book])
    const read = roundTrip(file)
    expect(read.ok && read.items).toEqual([
      {
        description: 'Grade 5 maths workbook',
        details: '',
        unitPriceMinor: 12_500,
        gstTreatment: 'zeroRated',
        currency: 'MVR',
      },
    ])
  })

  it('reads a backup made before saved clients and items as having none', () => {
    const { invoice, images } = withImages()
    const older: Partial<ReturnType<typeof buildBackup>> = buildBackup(invoice, images)
    delete older.clients
    delete older.items
    const read = roundTrip(older)
    expect(read.ok && read.clients).toEqual([])
    expect(read.ok && read.items).toEqual([])
  })

  it('refuses a backup whose items are malformed', () => {
    const { invoice, images } = withImages()
    const file = { ...buildBackup(invoice, images), items: [{ id: 'i1', description: 'Pen' }] }
    expect(roundTrip(file)).toEqual({ ok: false, problem: 'notBackup' })
  })

  it('refuses a backup whose clients are malformed', () => {
    const { invoice, images } = withImages()
    const file = { ...buildBackup(invoice, images), clients: [{ id: 'c1', name: '' }] }
    expect(roundTrip(file)).toEqual({ ok: false, problem: 'notBackup' })
  })

  it('reads an older invoice through the migrations', () => {
    const file = { app: 'invoicer', schemaVersion: 1, invoice: INVOICE_V1, assets: [] }
    const read = roundTrip(file)
    expect(read.ok).toBe(true)
  })

  it('drops an image that is missing, of another type, or mislabelled as one', () => {
    const { invoice, images } = withImages()
    const file = buildBackup(invoice, images)
    // The logo claims to be a PNG but is plain text; the signature is missing.
    file.assets = [
      {
        id: invoice.from.logoAssetId ?? '',
        mime: 'image/png',
        dataUrl: 'data:image/png;base64,aGk=',
      },
    ]
    const read = roundTrip(file)
    expect(read.ok && read.skippedImages).toBe(2)
    expect(read.ok && read.invoice.from.logoAssetId).toBeNull()
    expect(read.ok && read.invoice.signature).toBeNull()
  })

  it('takes the image type from the bytes', () => {
    const { invoice, images } = withImages()
    const file = buildBackup(invoice, images)
    for (const asset of file.assets) asset.mime = 'image/webp'
    const read = roundTrip(file)
    expect(read.ok && read.images.map((image) => image.mime)).toEqual(['image/png', 'image/png'])
  })

  it('refuses what is not a backup, a damaged one and one from a newer app', () => {
    expect(parseBackup('not json')).toEqual({ ok: false, problem: 'notBackup' })
    expect(roundTrip({ hello: 'world' })).toEqual({ ok: false, problem: 'notBackup' })
    const { invoice } = withImages()
    const damaged = { ...buildBackup(invoice, []), invoice: { ...invoice, items: [] } }
    expect(roundTrip(damaged)).toEqual({ ok: false, problem: 'damaged' })
    const newer = { ...buildBackup(invoice, []), schemaVersion: 99 }
    expect(roundTrip(newer)).toEqual({ ok: false, problem: 'newer' })
    const newerInvoice = { ...buildBackup(invoice, []), invoice: { ...invoice, schemaVersion: 99 } }
    expect(roundTrip(newerInvoice)).toEqual({ ok: false, problem: 'newer' })
  })

  it('refuses a file over the size limit before reading it', () => {
    expect(parseBackup(' '.repeat(MAX_BACKUP_BYTES + 1))).toEqual({
      ok: false,
      problem: 'tooLarge',
    })
  })
})

describe('withNewIds', () => {
  it('gives the invoice and its images new ids, keeping them linked', () => {
    const { invoice, images } = withImages()
    const renamed = withNewIds(invoice, images)
    expect(renamed.invoice.id).not.toBe(invoice.id)
    const [logo, signature] = renamed.images
    expect(renamed.invoice.from.logoAssetId).toBe(logo?.id)
    expect(renamed.invoice.signature?.assetId).toBe(signature?.id)
    expect(logo?.id).not.toBe(images[0]?.id)
    expect(renamed.invoice.items).toEqual(invoice.items)
  })
})

describe('backupFileName', () => {
  it('names the file by invoice number and day', () => {
    expect(backupFileName({ number: 'INV-0007' }, '2026-12-03')).toBe(
      'Invoicer backup INV-0007 2026-12-03.json',
    )
    expect(backupFileName({ number: '' }, '2026-12-03')).toBe('Invoicer backup 2026-12-03.json')
  })
})
