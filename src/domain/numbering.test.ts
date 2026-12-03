import { describe, expect, it } from 'vitest'
import { FIRST_INVOICE_NUMBER, nextFreeNumber, nextInvoiceNumber } from './numbering'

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

describe('nextFreeNumber', () => {
  const made = (number: string, createdAt: string) => ({ number, createdAt })

  it('follows the newest invoice, whichever is open', () => {
    expect(
      nextFreeNumber([
        made('INV-0003', '2026-12-01T09:00:00Z'),
        made('INV-0008', '2026-12-03T09:00:00Z'),
        made('INV-0005', '2026-12-02T09:00:00Z'),
      ]),
    ).toBe('INV-0009')
  })

  it('skips numbers already in use, ignoring case and spaces', () => {
    expect(
      nextFreeNumber([
        made('INV-0008', '2026-12-03T09:00:00Z'),
        made(' inv-0009 ', '2026-11-01T09:00:00Z'),
        made('INV-0010', '2026-11-02T09:00:00Z'),
      ]),
    ).toBe('INV-0011')
  })

  it('starts the sequence with no invoices, or after an empty number', () => {
    expect(nextFreeNumber([])).toBe(FIRST_INVOICE_NUMBER)
    expect(nextFreeNumber([made('', '2026-12-03T09:00:00Z')])).toBe(FIRST_INVOICE_NUMBER)
    expect(
      nextFreeNumber([made('', '2026-12-03T09:00:00Z'), made('INV-0001', '2026-12-01T09:00:00Z')]),
    ).toBe('INV-0002')
  })
})
