import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createLineItem } from '@/domain/defaults'
import type { LineItem } from '@/domain/invoice'
import { LIMITS } from '@/domain/invoice'
import type { ItemDetails } from '@/domain/savedItems'
import { getMeta, setMeta } from '@/storage/meta'
import { makeStorageUnavailable, simulateReload, useFreshDatabase } from '@/storage/test-utils'
import { useInvoiceStore } from './invoice'
import { useSavedItemsStore } from './savedItems'

// Saved items (PLAN.md §4.13): remembered on export, added as a line, removed with an
// undo, and kept in the browser across reloads.

function line(description: string, overrides: Partial<LineItem> = {}): LineItem {
  return { ...createLineItem(), description, ...overrides }
}

function item(description: string, overrides: Partial<ItemDetails> = {}): ItemDetails {
  return {
    description,
    details: '',
    unitPriceMinor: 0,
    gstTreatment: 'standard',
    currency: 'MVR',
    ...overrides,
  }
}

async function openStore() {
  setActivePinia(createPinia())
  const items = useSavedItemsStore()
  await items.load()
  return items
}

const descriptions = (items: ReturnType<typeof useSavedItemsStore>) =>
  items.items.map((saved) => saved.description)

beforeEach(useFreshDatabase)

describe('saved items', () => {
  it('keeps remembered lines across a reload', async () => {
    let items = await openStore()
    expect(items.items).toEqual([])
    await items.remember([line('Science reader', { unitPriceMinor: 9_000 }), line('Atlas')], 'USD')

    await simulateReload()
    items = await openStore()
    expect(descriptions(items)).toEqual(['Atlas', 'Science reader'])
    expect(items.items[1]).toMatchObject({ unitPriceMinor: 9_000, currency: 'USD' })
  })

  it('removes an item and restores it with the undo, in storage too', async () => {
    let items = await openStore()
    await items.remember([line('Atlas'), line('Pen')], 'MVR')
    const id = items.items[0]?.id ?? ''
    const removed = await items.remove(id)
    expect(removed?.description).toBe('Atlas')
    expect((await getMeta('savedItems'))?.map((saved) => saved.description)).toEqual(['Pen'])

    if (removed) await items.restore(removed)
    await simulateReload()
    items = await openStore()
    expect(descriptions(items)).toEqual(['Atlas', 'Pen'])
    expect(items.items[0]?.id).toBe(id)
  })

  it('never loses an item another tab saved in the meantime', async () => {
    const items = await openStore()
    await items.remember([line('Atlas')], 'MVR')
    await setMeta('savedItems', [
      ...((await getMeta('savedItems')) ?? []),
      { ...item('From the other tab'), id: 'other' },
    ])
    await items.remember([line('Pen')], 'MVR')
    expect(descriptions(items)).toEqual(['Atlas', 'From the other tab', 'Pen'])
  })

  it('works in memory when storage cannot be used', async () => {
    await makeStorageUnavailable()
    const items = await openStore()
    await items.remember([line('Atlas')], 'MVR')
    expect(descriptions(items)).toEqual(['Atlas'])
  })

  it('adds a backup’s items that are missing, and takes exactly those back', async () => {
    const items = await openStore()
    await items.remember([line('Atlas', { unitPriceMinor: 1 })], 'MVR')
    const added = await items.addFromBackup([item('Atlas', { unitPriceMinor: 2 }), item('Pen')])
    expect(descriptions(items)).toEqual(['Atlas', 'Pen'])
    expect(items.items[0]?.unitPriceMinor).toBe(1)
    await items.removeMany(added)
    expect(descriptions(items)).toEqual(['Atlas'])
  })
})

describe('adding a saved item as a line', () => {
  async function openInvoice() {
    setActivePinia(createPinia())
    const store = useInvoiceStore()
    await store.load()
    return store
  }

  it('fills in an empty last line, keeping its quantity', async () => {
    const store = await openInvoice()
    const blank = store.invoice.items[0]?.id
    const id = store.addSavedItem(item('Atlas', { details: 'Hardback', unitPriceMinor: 25_000 }))
    expect(id).toBe(blank)
    expect(store.invoice.items).toHaveLength(1)
    expect(store.invoice.items[0]).toMatchObject({
      description: 'Atlas',
      details: 'Hardback',
      unitPriceMinor: 25_000,
      quantityMilli: 1000,
      gstTreatment: 'standard',
    })
  })

  it('adds a new line at the end when the last one has been typed into', async () => {
    const store = await openInvoice()
    const first = store.invoice.items[0]?.id ?? ''
    store.updateLine(first, { description: 'Pen' })
    const id = store.addSavedItem(item('Atlas', { gstTreatment: 'zeroRated' }))
    expect(store.invoice.items.map((each) => each.description)).toEqual(['Pen', 'Atlas'])
    expect(store.invoice.items[1]).toMatchObject({
      id,
      quantityMilli: 1000,
      gstTreatment: 'zeroRated',
    })
  })

  it('copies the price as it was saved, without converting it', async () => {
    const store = await openInvoice()
    store.setCurrency('USD')
    store.addSavedItem(item('Atlas', { unitPriceMinor: 25_000, currency: 'MVR' }))
    expect(store.invoice.items[0]?.unitPriceMinor).toBe(25_000)
  })

  it('adds nothing when the invoice has no room for another line', async () => {
    const store = await openInvoice()
    store.updateLine(store.invoice.items[0]?.id ?? '', { description: 'Pen' })
    while (store.canAddLine) store.addLine()
    // The last line is empty, so it is filled in.
    expect(store.addSavedItem(item('Atlas'))).not.toBeNull()
    expect(store.invoice.items).toHaveLength(LIMITS.items)
    expect(store.addSavedItem(item('Pen'))).toBeNull()
    expect(store.invoice.items).toHaveLength(LIMITS.items)
  })
})
