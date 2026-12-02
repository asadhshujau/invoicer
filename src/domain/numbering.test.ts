import { describe, expect, it } from 'vitest'
import { FIRST_INVOICE_NUMBER, nextInvoiceNumber } from './numbering'

describe('nextInvoiceNumber', () => {
  it('advances the trailing number and keeps its width', () => {
    expect(nextInvoiceNumber('INV-0001')).toBe('INV-0002')
    expect(nextInvoiceNumber('INV-0007')).toBe('INV-0008')
    expect(nextInvoiceNumber('INV-0099')).toBe('INV-0100')
  })

  it('grows past the padding instead of wrapping', () => {
    expect(nextInvoiceNumber('INV-9999')).toBe('INV-10000')
    expect(nextInvoiceNumber('9')).toBe('10')
  })

  it('changes only the last run of digits', () => {
    expect(nextInvoiceNumber('2026/015')).toBe('2026/016')
    expect(nextInvoiceNumber('INV-2026-001')).toBe('INV-2026-002')
    expect(nextInvoiceNumber('0')).toBe('1')
  })

  it('handles numbers beyond the safe-integer range', () => {
    expect(nextInvoiceNumber('99999999999999999999')).toBe('100000000000000000000')
  })

  it('appends -2 when there is no trailing number, so it is never reused', () => {
    expect(nextInvoiceNumber('ABC')).toBe('ABC-2')
    expect(nextInvoiceNumber('2026/07-A')).toBe('2026/07-A-2')
  })

  it('ignores surrounding spaces', () => {
    expect(nextInvoiceNumber('  INV-0007 ')).toBe('INV-0008')
  })

  it('starts the sequence from an empty number', () => {
    expect(nextInvoiceNumber('')).toBe(FIRST_INVOICE_NUMBER)
    expect(nextInvoiceNumber('   ')).toBe('INV-0001')
  })
})
