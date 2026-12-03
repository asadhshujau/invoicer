import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PreparedImage } from '@/domain/images'
import { SCHEMA_VERSION } from '@/domain/invoice'
import { fullInvoice } from '@/domain/test-fixtures'
import { putInvoiceWithImages, putRawInvoice, useFreshDatabase } from '@/storage/test-utils'
import { createTabChannel } from '@/storage/tabSync'
import { useAssetsStore } from './assets'
import { useInvoiceStore } from './invoice'

// Two tabs on one invoice (PLAN.md §4.11): a tab that another has saved over catches up
// with refresh() before it is edited again, and never throws away its own unsaved work.
// Each tab is its own Pinia over the same stored data.

function image(): PreparedImage {
  return {
    blob: new Blob([new Uint8Array(4)], { type: 'image/png' }),
    mime: 'image/png',
    width: 64,
    height: 32,
  }
}

async function openTab() {
  const pinia = createPinia()
  const store = useInvoiceStore(pinia)
  await store.load()
  return { store, assets: useAssetsStore(pinia) }
}

const descriptions = (store: ReturnType<typeof useInvoiceStore>) =>
  store.invoice.items.map((item) => item.description)

beforeEach(async () => {
  await useFreshDatabase()
  await putInvoiceWithImages(fullInvoice())
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('refresh', () => {
  it('shows what another tab saved, with nothing left to save', async () => {
    const first = await openTab()
    const second = await openTab()
    first.store.updateLine(first.store.invoice.items[0]?.id ?? '', {
      description: 'From the first tab',
    })
    await first.store.save()

    expect(await second.store.refresh()).toBe(true)
    expect(descriptions(second.store)[0]).toBe('From the first tab')
    expect(second.store.hasUnsavedChanges).toBe(false)
    expect(second.store.saveState).toBe('saved')
  })

  it('changes nothing when this tab already has the latest', async () => {
    const first = await openTab()
    const before = first.store.revision
    expect(await first.store.refresh()).toBe(false)
    first.store.updateDetails({ notes: 'Saved here' })
    await first.store.save()
    expect(await first.store.refresh()).toBe(false)
    expect(first.store.revision).toBe(before + 1)
  })

  it('keeps changes this tab has not saved, which then win', async () => {
    const first = await openTab()
    const second = await openTab()
    first.store.updateDetails({ notes: 'First' })
    await first.store.save()
    second.store.updateDetails({ notes: 'Second, not saved yet' })

    expect(await second.store.refresh()).toBe(false)
    expect(second.store.invoice.notes).toBe('Second, not saved yet')
    await second.store.save()
    expect(await first.store.refresh()).toBe(true)
    expect(first.store.invoice.notes).toBe('Second, not saved yet')
  })

  it('follows a new invoice started in another tab, with its logo', async () => {
    const first = await openTab()
    const second = await openTab()
    expect(await first.store.setLogo(image())).toBe('ok')
    await first.store.startNewInvoice({ keepDetails: true, keepClient: false }, 'INV-0002')
    await first.store.save()

    expect(await second.store.refresh()).toBe(true)
    expect(second.store.invoice.id).toBe(first.store.invoice.id)
    expect(second.store.invoice.number).toBe(first.store.invoice.number)
    expect(second.assets.get(second.store.invoice.from.logoAssetId)).not.toBeNull()
  })

  it('follows an invoice opened from the list in another tab', async () => {
    const first = await openTab()
    first.store.updateDetails({ notes: 'The first invoice' })
    await first.store.save()
    const firstId = first.store.invoice.id
    await first.store.startNewInvoice({ keepDetails: true, keepClient: false }, 'INV-0002')
    await first.store.save()
    const second = await openTab()
    expect(second.store.invoice.number).toBe('INV-0002')

    expect(await first.store.openInvoice(firstId)).toBe('ok')
    expect(await second.store.refresh()).toBe(true)
    expect(second.store.invoice.notes).toBe('The first invoice')
  })

  it('frees the images it no longer shows', async () => {
    const first = await openTab()
    expect(await first.store.setLogo(image())).toBe('ok')
    await first.store.save()
    const second = await openTab()
    const logoId = second.store.invoice.from.logoAssetId
    expect(second.assets.get(logoId)).not.toBeNull()

    first.store.removeLogo()
    await first.store.save()
    expect(await second.store.refresh()).toBe(true)
    expect(second.store.invoice.from.logoAssetId).toBeNull()
    expect(second.assets.get(logoId)).toBeNull()
  })

  it('stops saving when a newer version of the app saved in another tab', async () => {
    const second = await openTab()
    await putRawInvoice({
      ...fullInvoice(),
      id: second.store.invoice.id,
      schemaVersion: SCHEMA_VERSION + 1,
    })
    expect(await second.store.refresh()).toBe(false)
    expect(second.store.storageIssue).toBe('newerVersion')
    expect(second.store.saveState).toBe('off')
  })
})

describe('being told', () => {
  it('marks this tab out of date when another tab saves, until it refreshes', async () => {
    const tab = await openTab()
    expect(tab.store.stale).toBe(false)
    const other = createTabChannel()
    other.announceSaved(tab.store.invoice.id)
    await vi.waitFor(() => expect(tab.store.stale).toBe(true))
    other.close()
    await tab.store.refresh()
    expect(tab.store.stale).toBe(false)
  })
})
