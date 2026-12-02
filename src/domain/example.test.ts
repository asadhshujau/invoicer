import { describe, expect, it } from 'vitest'
import { createExampleInvoice } from './example'
import { parseInvoice } from './schema'
import { FIXED_NOW, FIXED_TODAY } from './test-fixtures'
import { computeTotals } from './totals'

describe('createExampleInvoice', () => {
  const example = createExampleInvoice({ now: FIXED_NOW, number: 'INV-0007' })

  it('is a valid, partly paid tax invoice dated today, keeping the number', () => {
    expect(parseInvoice(example).ok).toBe(true)
    expect(example.number).toBe('INV-0007')
    expect(example.issueDate).toBe(FIXED_TODAY)
    expect(example.title).toBe('TAX INVOICE')
    expect(example.gst?.rateMilliPercent).toBe(8_000)
    const totals = computeTotals(example)
    expect(totals.status).toBe('partiallyPaid')
    expect(totals.totalMinor).toBe(4_708_800)
  })

  it('uses no images and only reserved example addresses', () => {
    expect(example.from.logoAssetId).toBeNull()
    expect(example.signature).toBeNull()
    expect(example.from.email.endsWith('@example.com')).toBe(true)
  })

  it('gives each line its own id, every time', () => {
    const again = createExampleInvoice({ now: FIXED_NOW, number: 'INV-0007' })
    const ids = [...example.items, ...again.items].map((line) => line.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(again.id).not.toBe(example.id)
  })
})
