import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createLineItem } from './defaults'
import type { LineItem } from './invoice'
import {
  addMissingItems,
  itemAsLinePatch,
  itemHint,
  itemMatches,
  MAX_SAVED_ITEMS,
  rememberItems,
  removeItem,
  restoreItem,
  SavedItemsSchema,
  type ItemDetails,
  type SavedItem,
} from './savedItems'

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

function counter() {
  let next = 0
  return () => `id-${++next}`
}

const descriptions = (list: readonly SavedItem[]) => list.map((saved) => saved.description)

describe('rememberItems', () => {
  it('saves each described line without its quantity, trimmed, alphabetical', () => {
    const list = rememberItems(
      [],
      [
        line('  Science reader ', { unitPriceMinor: 9_000, quantityMilli: 12_000 }),
        line('Atlas', { details: 'Hardback', unitPriceMinor: 25_000, gstTreatment: 'exempt' }),
      ],
      'MVR',
      counter(),
    )
    expect(list).toEqual([
      {
        id: 'id-2',
        description: 'Atlas',
        details: 'Hardback',
        unitPriceMinor: 25_000,
        gstTreatment: 'exempt',
        currency: 'MVR',
      },
      {
        id: 'id-1',
        description: 'Science reader',
        details: '',
        unitPriceMinor: 9_000,
        gstTreatment: 'standard',
        currency: 'MVR',
      },
    ])
  })

  it('skips lines without a description', () => {
    const list = rememberItems([], [line(''), line('   '), createLineItem()], 'MVR')
    expect(list).toEqual([])
  })

  it('updates an item sold again under the same description, keeping its id', () => {
    const makeId = counter()
    const first = rememberItems([], [line('Atlas', { unitPriceMinor: 25_000 })], 'MVR', makeId)
    const again = rememberItems(first, [line('ATLAS ', { unitPriceMinor: 27_500 })], 'USD', makeId)
    expect(again).toHaveLength(1)
    expect(again[0]).toMatchObject({ id: 'id-1', unitPriceMinor: 27_500, currency: 'USD' })
  })

  it('returns the same list when nothing changed', () => {
    const list = rememberItems([], [line('Atlas', { unitPriceMinor: 25_000 })], 'MVR')
    expect(rememberItems(list, [line(' Atlas', { unitPriceMinor: 25_000 })], 'MVR')).toBe(list)
  })

  it('lets the last of two lines with the same description win', () => {
    const list = rememberItems(
      [],
      [line('Atlas', { unitPriceMinor: 1 }), line('Atlas', { unitPriceMinor: 2 })],
      'MVR',
    )
    expect(list.map((saved) => saved.unitPriceMinor)).toEqual([2])
  })

  it('adds nothing new to a full list, but still updates what is there', () => {
    const makeId = counter()
    const full = Array.from({ length: MAX_SAVED_ITEMS }, (_, index) => ({
      ...item(`Item ${String(index).padStart(3, '0')}`),
      id: makeId(),
    }))
    expect(rememberItems(full, [line('One more')], 'MVR')).toBe(full)
    const updated = rememberItems(full, [line('Item 000', { unitPriceMinor: 5 })], 'MVR')
    expect(updated).toHaveLength(MAX_SAVED_ITEMS)
    expect(updated.find((saved) => saved.description === 'Item 000')?.unitPriceMinor).toBe(5)
  })
})

describe('removing and restoring', () => {
  it('removes an item and puts it back as it was', () => {
    const list = rememberItems([], [line('Atlas'), line('Pen')], 'MVR', counter())
    const atlas = list[0] as SavedItem
    const without = removeItem(list, atlas.id)
    expect(descriptions(without)).toEqual(['Pen'])
    expect(restoreItem(without, atlas)).toEqual(list)
  })

  it('does not restore over an item of the same description saved since', () => {
    const list = rememberItems([], [line('Atlas', { unitPriceMinor: 1 })], 'MVR', counter())
    const atlas = list[0] as SavedItem
    const resaved = rememberItems(removeItem(list, atlas.id), [line('atlas')], 'MVR')
    expect(restoreItem(resaved, atlas)).toBe(resaved)
  })
})

describe('addMissingItems', () => {
  it('adds only items not saved yet, under new ids, and says which', () => {
    const makeId = counter()
    const list = rememberItems([], [line('Atlas', { unitPriceMinor: 1 })], 'MVR', makeId)
    const { list: next, added } = addMissingItems(
      list,
      [item('atlas', { unitPriceMinor: 99 }), item('Pen'), item('')],
      makeId,
    )
    expect(descriptions(next)).toEqual(['Atlas', 'Pen'])
    expect(next[0]?.unitPriceMinor).toBe(1)
    expect(added).toEqual(['id-2'])
  })
})

describe('itemAsLinePatch', () => {
  it('fills in everything but the quantity', () => {
    expect(itemAsLinePatch(item('Atlas', { details: 'Hardback', unitPriceMinor: 5 }))).toEqual({
      description: 'Atlas',
      details: 'Hardback',
      unitPriceMinor: 5,
      gstTreatment: 'standard',
    })
  })
})

describe('itemHint and itemMatches', () => {
  it('shows the first line of the details, and a treatment other than standard', () => {
    expect(itemHint(item('Atlas'))).toBe('')
    expect(itemHint(item('Atlas', { details: '\n Hardback \nSecond' }))).toBe('Hardback')
    expect(itemHint(item('Atlas', { details: 'Hardback', gstTreatment: 'zeroRated' }))).toBe(
      'Hardback · Zero-rated',
    )
    expect(itemHint(item('Atlas', { gstTreatment: 'exempt' }))).toBe('Exempt')
  })

  it('matches every word typed, in the description or details, ignoring case', () => {
    const atlas = item('World atlas', { details: 'Hardback edition' })
    expect(itemMatches(atlas, 'ATLAS')).toBe(true)
    expect(itemMatches(atlas, 'atlas hard')).toBe(true)
    expect(itemMatches(atlas, 'atlas paperback')).toBe(false)
  })
})

describe('SavedItemsSchema', () => {
  const valid = { ...item('Atlas'), id: 'a' }

  it('accepts a saved list', () => {
    expect(v.is(SavedItemsSchema, [valid])).toBe(true)
  })

  it('refuses a blank description, a bad price, treatment or currency, and repeated ids', () => {
    expect(v.is(SavedItemsSchema, [{ ...valid, description: '  ' }])).toBe(false)
    expect(v.is(SavedItemsSchema, [{ ...valid, unitPriceMinor: -1 }])).toBe(false)
    expect(v.is(SavedItemsSchema, [{ ...valid, unitPriceMinor: 1.5 }])).toBe(false)
    expect(v.is(SavedItemsSchema, [{ ...valid, gstTreatment: 'reduced' }])).toBe(false)
    expect(v.is(SavedItemsSchema, [{ ...valid, currency: 'EUR' }])).toBe(false)
    expect(v.is(SavedItemsSchema, [valid, { ...valid, description: 'Pen' }])).toBe(false)
  })
})
