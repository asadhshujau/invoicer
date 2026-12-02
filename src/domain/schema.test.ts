import { describe, expect, it } from 'vitest'
import type { Invoice } from './invoice'
import { LIMITS } from './invoice'
import { parseInvoice, sameInvoice } from './schema'
import { fullInvoice, invoiceWith, line, payment } from './test-fixtures'

/** Parses a copy of the full invoice with one change applied to it. */
function parseWith(change: (raw: Record<string, unknown> & Invoice) => void) {
  const raw = structuredClone(fullInvoice()) as Record<string, unknown> & Invoice
  change(raw)
  return parseInvoice(raw)
}

function issuesOf(result: ReturnType<typeof parseInvoice>): string[] {
  return result.ok ? [] : result.issues
}

describe('parseInvoice: accepts', () => {
  it('a complete invoice, unchanged, including after a JSON round trip', () => {
    const invoice = fullInvoice()
    expect(parseInvoice(invoice)).toEqual({ ok: true, invoice })
    expect(parseInvoice(JSON.parse(JSON.stringify(invoice)))).toEqual({ ok: true, invoice })
  })

  it('an invoice with no GST details at all, since the app accepts any invoice', () => {
    const result = parseInvoice(
      invoiceWith({
        title: '',
        number: '',
        gst: null,
        items: [{ ...line(0, 0), description: '' }],
      }),
    )
    expect(result.ok).toBe(true)
  })

  it('every optional setting', () => {
    const result = parseInvoice(
      invoiceWith({
        currency: 'USD',
        mvrPerUsdE4: 154_200,
        discount: { kind: 'fixed', value: 500 },
        dueDate: null,
        paymentTerms: 'custom',
        appearance: { template: 'minimal', accent: '#AABBCC', pageSize: 'letter' },
      }),
    )
    expect(result.ok).toBe(true)
  })

  it('and drops keys it does not know', () => {
    const result = parseWith((raw) => {
      raw.surprise = true
    })
    expect(result.ok && 'surprise' in result.invoice).toBe(false)
  })
})

describe('parseInvoice: rejects', () => {
  it('values that are not invoices', () => {
    for (const value of [null, undefined, 42, 'invoice', [], {}]) {
      expect(parseInvoice(value).ok).toBe(false)
    }
  })

  it('a missing field, and says where', () => {
    const result = parseWith((raw) => {
      Reflect.deleteProperty(raw, 'from')
    })
    expect(issuesOf(result).some((issue) => issue.startsWith('from'))).toBe(true)
  })

  it('a record from another schema version', () => {
    expect(parseWith((raw) => (raw.schemaVersion = 0)).ok).toBe(false)
    expect(parseWith((raw) => (raw.schemaVersion = 2)).ok).toBe(false)
  })

  it('negative, fractional and non-finite amounts', () => {
    for (const bad of [-1, 12.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = parseWith((raw) => {
        if (raw.items[0]) raw.items[0].unitPriceMinor = bad
      })
      expect(
        issuesOf(result).some((issue) => issue.startsWith('items.0.unitPriceMinor')),
        String(bad),
      ).toBe(true)
    }
  })

  it('amounts over the limits', () => {
    expect(parseWith((raw) => raw.items.push(line(LIMITS.quantityMilli + 1, 1))).ok).toBe(false)
    expect(parseWith((raw) => raw.items.push(line(1_000, LIMITS.amountMinor + 1))).ok).toBe(false)
    // Each within its own limit, and the line amount exactly at it: 1,000,000 × 1,000.00
    expect(parseWith((raw) => raw.items.push(line(LIMITS.quantityMilli, 100_000))).ok).toBe(true)
    // One laari more and the line amount is over
    expect(parseWith((raw) => raw.items.push(line(LIMITS.quantityMilli, 100_001))).ok).toBe(false)
    expect(
      parseWith((raw) => (raw.payments = [payment('2026-12-05', LIMITS.amountMinor + 1)])).ok,
    ).toBe(false)
  })

  it('too many lines, and none at all', () => {
    expect(
      parseWith((raw) => (raw.items = Array.from({ length: LIMITS.items + 1 }, () => line(1, 1))))
        .ok,
    ).toBe(false)
    expect(parseWith((raw) => (raw.items = [])).ok).toBe(false)
  })

  it('duplicate ids, which would confuse the list on screen', () => {
    expect(
      parseWith((raw) => {
        const first = raw.items[0]
        if (first) raw.items.push({ ...first })
      }).ok,
    ).toBe(false)
  })

  it('dates that are not real calendar dates', () => {
    expect(parseWith((raw) => (raw.issueDate = '2026-02-30')).ok).toBe(false)
    expect(parseWith((raw) => (raw.dueDate = '02/12/2026')).ok).toBe(false)
    expect(parseWith((raw) => (raw.createdAt = 'yesterday')).ok).toBe(false)
  })

  it('values outside the allowed choices', () => {
    expect(parseWith((raw) => Object.assign(raw, { currency: 'EUR' })).ok).toBe(false)
    expect(parseWith((raw) => Object.assign(raw, { paymentTerms: 'net60' })).ok).toBe(false)
    expect(
      parseWith((raw) => (raw.items = [Object.assign(line(1_000, 1), { gstTreatment: 'reduced' })]))
        .ok,
    ).toBe(false)
    expect(
      parseWith((raw) => Object.assign(raw, { discount: { kind: 'bogus', value: 1 } })).ok,
    ).toBe(false)
    expect(parseWith((raw) => (raw.appearance.accent = 'red')).ok).toBe(false)
    expect(parseWith((raw) => (raw.appearance.accent = '#abc')).ok).toBe(false)
  })

  it('rates over 100% and an exchange rate of zero', () => {
    expect(parseWith((raw) => (raw.gst = { preset: 'custom', rateMilliPercent: 100_001 })).ok).toBe(
      false,
    )
    expect(parseWith((raw) => (raw.discount = { kind: 'percent', value: 100_001 })).ok).toBe(false)
    expect(parseWith((raw) => (raw.mvrPerUsdE4 = 0)).ok).toBe(false)
  })

  it('text longer than the limit', () => {
    expect(parseWith((raw) => (raw.notes = 'x'.repeat(LIMITS.textLength + 1))).ok).toBe(false)
  })
})

describe('sameInvoice', () => {
  it('is true for the same data, whatever order the fields were set in', () => {
    const invoice = fullInvoice()
    const reordered = Object.fromEntries(Object.entries(invoice).reverse()) as Invoice
    expect(sameInvoice(invoice, structuredClone(invoice))).toBe(true)
    expect(sameInvoice(invoice, reordered)).toBe(true)
  })

  it('is false when anything differs, however small', () => {
    const invoice = fullInvoice()
    const edited = structuredClone(invoice)
    const line = edited.items[0]
    if (line) line.quantityMilli += 1
    expect(sameInvoice(invoice, edited)).toBe(false)
    expect(sameInvoice(invoice, { ...invoice, updatedAt: '2030-01-01T00:00:00.000Z' })).toBe(false)
  })

  it('is false for an invoice the schema refuses', () => {
    const broken = { ...fullInvoice(), number: 42 } as unknown as Invoice
    expect(sameInvoice(broken, broken)).toBe(false)
  })
})
