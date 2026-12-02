import { beforeEach, describe, expect, it } from 'vitest'
import { invoiceWith } from '@/domain/test-fixtures'
import { assetRepository, deleteUnusedAssets, InvalidAssetError } from './assetRepository'
import { invoiceRepository } from './invoiceRepository'
import {
  putRawAsset,
  putRawInvoice,
  simulateReload,
  storedAssetIds,
  testAsset,
  useFreshDatabase,
} from './test-utils'

beforeEach(useFreshDatabase)

describe('assetRepository', () => {
  it('stores an image and reads it back after a reload', async () => {
    const asset = testAsset('logo-1')
    await assetRepository.put(asset)
    await simulateReload()
    const read = await assetRepository.get('logo-1')
    expect(read).toMatchObject({ id: 'logo-1', mime: 'image/png', width: 40, height: 20 })
    expect(read?.blob).toBeInstanceOf(Blob)
    expect(read?.blob.size).toBe(4)
  })

  it('returns null for a missing image', async () => {
    expect(await assetRepository.get('nope')).toBeNull()
  })

  it('returns null for a damaged record, and leaves it in place', async () => {
    await putRawAsset({ id: 'bad', blob: 'not a blob', mime: 'image/png', width: 1, height: 1 })
    await putRawAsset({ ...testAsset('gif'), mime: 'image/gif' })
    expect(await assetRepository.get('bad')).toBeNull()
    expect(await assetRepository.get('gif')).toBeNull()
    expect(await storedAssetIds()).toEqual(['bad', 'gif'])
  })

  it('refuses to write a malformed image', async () => {
    await expect(assetRepository.put(testAsset('x', { width: 0 }))).rejects.toBeInstanceOf(
      InvalidAssetError,
    )
    expect(await storedAssetIds()).toEqual([])
  })

  it('deletes and lists by id', async () => {
    await assetRepository.put(testAsset('a'))
    await assetRepository.put(testAsset('b'))
    await assetRepository.delete('a')
    expect(await assetRepository.list()).toEqual(['b'])
  })
})

describe('deleteUnusedAssets', () => {
  function invoiceUsing(logo: string | null, signature: string | null = null) {
    const invoice = invoiceWith()
    invoice.from.logoAssetId = logo
    invoice.signature = signature ? { assetId: signature, signerName: '' } : null
    return invoice
  }

  it('deletes images no stored invoice uses, and keeps the ones in use', async () => {
    for (const id of ['used', 'signed', 'old', 'older']) await assetRepository.put(testAsset(id))
    await invoiceRepository.put(invoiceUsing('used', 'signed'))
    expect(await deleteUnusedAssets(() => [])).toBe(2)
    expect(await storedAssetIds()).toEqual(['signed', 'used'])
  })

  it('keeps what the caller says is in use', async () => {
    await assetRepository.put(testAsset('new'))
    await assetRepository.put(testAsset('old'))
    expect(await deleteUnusedAssets(() => ['new'])).toBe(1)
    expect(await storedAssetIds()).toEqual(['new'])
  })

  it('asks what to keep only after reading, so a newly used image survives', async () => {
    await assetRepository.put(testAsset('new'))
    let picked = false
    const sweeping = deleteUnusedAssets(() => (picked ? ['new'] : []))
    // The invoice picks up the image while the sweep is reading.
    picked = true
    await sweeping
    expect(await storedAssetIds()).toEqual(['new'])
  })

  it('deletes nothing while a stored invoice cannot be read', async () => {
    await assetRepository.put(testAsset('maybe-used'))
    await putRawInvoice({ id: 'damaged', schemaVersion: 1, from: { logoAssetId: 'maybe-used' } })
    expect(await deleteUnusedAssets(() => [])).toBe(0)
    expect(await storedAssetIds()).toEqual(['maybe-used'])
  })

  it('deletes nothing while a stored invoice is from a newer version', async () => {
    await assetRepository.put(testAsset('maybe-used'))
    await putRawInvoice({ id: 'newer', schemaVersion: 999 })
    expect(await deleteUnusedAssets(() => [])).toBe(0)
    expect(await storedAssetIds()).toEqual(['maybe-used'])
  })
})
