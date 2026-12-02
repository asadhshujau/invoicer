import { describe, expect, it } from 'vitest'
import { createBlankInvoice, createLineItem } from './defaults'
import { LIMITS } from './invoice'
import {
  duplicateLineItem,
  isBlankInvoice,
  isBlankLine,
  isBlankParty,
  lineFitsLimits,
} from './lines'
import { fullInvoice, line } from './test-fixtures'

describe('lineFitsLimits', () => {
  it('accepts ordinary lines and zero', () => {
    expect(lineFitsLimits(2000, 150_000)).toBe(true)
    expect(lineFitsLimits(0, 0)).toBe(true)
  })

  it('accepts a line exactly at the limit', () => {
    expect(lineFitsLimits(1000, LIMITS.amountMinor)).toBe(true)
    expect(lineFitsLimits(LIMITS.quantityMilli, 100)).toBe(true)
  })

  it('refuses a quantity or price beyond its own limit', () => {
    expect(lineFitsLimits(LIMITS.quantityMilli + 1, 0)).toBe(false)
    expect(lineFitsLimits(1000, LIMITS.amountMinor + 1)).toBe(false)
  })

  it('refuses a line whose amount is beyond the limit, though each part is within', () => {
    expect(lineFitsLimits(2000, LIMITS.amountMinor)).toBe(false)
    // 1,000,000 × 1,000,000,000.00: far beyond a safe integer, must not throw.
    expect(lineFitsLimits(LIMITS.quantityMilli, LIMITS.amountMinor)).toBe(false)
  })

  it('compares the line amount after rounding', () => {
    // 1.5 × 666,666,666.66 = 999,999,999.99: within.
    expect(lineFitsLimits(1500, 66_666_666_666)).toBe(true)
    // 1.5 × 666,666,666.67 = 1,000,000,000.005, which rounds up past the limit.
    expect(lineFitsLimits(1500, 66_666_666_667)).toBe(false)
  })

  it('refuses negative, fractional and non-finite values', () => {
    expect(lineFitsLimits(-1, 100)).toBe(false)
    expect(lineFitsLimits(1000, -1)).toBe(false)
    expect(lineFitsLimits(1.5, 100)).toBe(false)
    expect(lineFitsLimits(Number.NaN, 100)).toBe(false)
  })
})

describe('duplicateLineItem', () => {
  it('copies every field under a new id', () => {
    const original = line(2500, 1999, 'zeroRated')
    const copy = duplicateLineItem(original)
    expect(copy.id).not.toBe(original.id)
    expect({ ...copy, id: original.id }).toEqual(original)
  })
})

describe('isBlankLine', () => {
  it('is true for a new line', () => {
    expect(isBlankLine(createLineItem())).toBe(true)
  })

  it('is false once anything has been typed or chosen', () => {
    const blank = createLineItem()
    expect(isBlankLine({ ...blank, description: 'x' })).toBe(false)
    expect(isBlankLine({ ...blank, details: 'x' })).toBe(false)
    expect(isBlankLine({ ...blank, quantityMilli: 2000 })).toBe(false)
    expect(isBlankLine({ ...blank, unitPriceMinor: 1 })).toBe(false)
    expect(isBlankLine({ ...blank, gstTreatment: 'exempt' })).toBe(false)
  })
})

describe('isBlankParty and isBlankInvoice', () => {
  it('counts a party as blank only with no text and no logo', () => {
    const blank = createBlankInvoice().from
    expect(isBlankParty(blank)).toBe(true)
    expect(isBlankParty({ ...blank, name: '   ' })).toBe(true)
    expect(isBlankParty({ ...blank, phone: '7' })).toBe(false)
    expect(isBlankParty({ ...blank, logoAssetId: 'logo' })).toBe(false)
  })

  it('counts a new invoice as blank, and any party or line typed into as not', () => {
    const invoice = createBlankInvoice()
    expect(isBlankInvoice(invoice)).toBe(true)
    expect(isBlankInvoice({ ...invoice, to: { ...invoice.to, name: 'Acme' } })).toBe(false)
    const typed = {
      ...invoice,
      items: [...invoice.items, { ...createLineItem(), quantityMilli: 2000 }],
    }
    expect(isBlankInvoice(typed)).toBe(false)
    expect(isBlankInvoice(fullInvoice())).toBe(false)
  })

  it('does not count notes or the number, which every invoice has', () => {
    const invoice = createBlankInvoice()
    expect(isBlankInvoice({ ...invoice, notes: 'Thanks', number: 'INV-0042' })).toBe(true)
  })
})
