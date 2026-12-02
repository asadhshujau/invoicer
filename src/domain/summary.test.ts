import { describe, expect, it } from 'vitest'
import { fullInvoice, invoiceWith, line, payment } from './test-fixtures'
import { equivalentSummary, summaryRows } from './summary'
import { computeTotals } from './totals'
import type { Invoice } from './invoice'

function rowsOf(invoice: Invoice) {
  return summaryRows(invoice, computeTotals(invoice))
}

describe('summaryRows', () => {
  it('shows subtotal, GST and total on a plain tax invoice', () => {
    const invoice = invoiceWith({ items: [line(2000, 150_000)] })
    expect(rowsOf(invoice)).toEqual([
      { key: 'subtotal', label: 'Subtotal', amountMinor: 300_000, kind: 'amount' },
      { key: 'gst', label: 'GST 8%', amountMinor: 24_000, kind: 'amount' },
      { key: 'total', label: 'Total (MVR)', amountMinor: 324_000, kind: 'total' },
    ])
  })

  it('drops the GST row with No GST, and names the currency in the total', () => {
    const invoice = invoiceWith({ gst: null, currency: 'USD', items: [line(1000, 5000)] })
    expect(rowsOf(invoice).map((row) => row.label)).toEqual(['Subtotal', 'Total (USD)'])
  })

  it('lists every optional row in the order of the calculation', () => {
    const rows = rowsOf(fullInvoice())
    expect(rows.map((row) => row.label)).toEqual([
      'Subtotal',
      'Discount 5%',
      'Service charge 10%',
      'Zero-rated',
      'Exempt',
      'GST 8%',
      'Green tax',
      'Total (MVR)',
      'Amount paid',
      'Balance due',
    ])
    expect(rows.find((row) => row.key === 'discount')?.kind).toBe('deduction')
  })

  it('shows amount paid and balance due once there is a payment, the balance standing out', () => {
    const items = [line(1000, 100_000)]
    expect(rowsOf(invoiceWith({ items })).map((row) => row.key)).not.toContain('paid')

    const invoice = invoiceWith({ items, payments: [payment('2026-12-03', 40_000)] })
    expect(rowsOf(invoice).slice(-3)).toEqual([
      { key: 'total', label: 'Total (MVR)', amountMinor: 108_000, kind: 'total' },
      { key: 'paid', label: 'Amount paid', amountMinor: 40_000, kind: 'amount' },
      { key: 'balance', label: 'Balance due', amountMinor: 68_000, kind: 'balance' },
    ])
  })

  it('shows a balance of zero, never below, when more was paid than owed', () => {
    const invoice = invoiceWith({
      items: [line(1000, 10_000)],
      payments: [payment('2026-12-03', 50_000)],
    })
    expect(rowsOf(invoice).at(-1)).toMatchObject({ key: 'balance', amountMinor: 0 })
  })

  it('takes every amount from computeTotals', () => {
    const invoice = fullInvoice()
    const totals = computeTotals(invoice)
    const byKey = Object.fromEntries(
      summaryRows(invoice, totals).map((row) => [row.key, row.amountMinor]),
    )
    expect(byKey).toMatchObject({
      subtotal: totals.subtotalMinor,
      discount: totals.discountMinor,
      serviceCharge: totals.serviceChargeMinor,
      zeroRated: totals.zeroRatedMinor,
      exempt: totals.exemptMinor,
      gst: totals.gstMinor,
      total: totals.totalMinor,
      paid: totals.paidMinor,
      balance: totals.balanceDueMinor,
    })
  })

  it('shows a zero-rated row only when a line is zero-rated, and never with No GST', () => {
    const items = [line(1000, 100), line(1000, 100, 'zeroRated')]
    expect(rowsOf(invoiceWith({ items })).map((row) => row.key)).toContain('zeroRated')
    expect(rowsOf(invoiceWith({ items })).map((row) => row.key)).not.toContain('exempt')
    expect(rowsOf(invoiceWith({ items, gst: null })).map((row) => row.key)).not.toContain(
      'zeroRated',
    )
  })

  it('labels a fixed discount without a rate, and an unnamed charge plainly', () => {
    const invoice = invoiceWith({
      items: [line(1000, 10_000)],
      discount: { kind: 'fixed', value: 500 },
      extraCharges: [{ id: 'c1', label: '  ', amountMinor: 100 }],
    })
    const labels = rowsOf(invoice).map((row) => row.label)
    expect(labels).toContain('Discount')
    expect(labels).toContain('Charge')
  })

  it('shows a custom rate with its decimals', () => {
    const invoice = invoiceWith({ gst: { preset: 'custom', rateMilliPercent: 12_500 } })
    expect(rowsOf(invoice).find((row) => row.key === 'gst')?.label).toBe('GST 12.5%')
  })
})

describe('equivalentSummary', () => {
  function equivalentOf(invoice: Invoice) {
    return equivalentSummary(invoice, computeTotals(invoice))
  }

  it('shows the rate, and GST and total in MVR, on a USD invoice with a rate', () => {
    const invoice = invoiceWith({
      currency: 'USD',
      mvrPerUsdE4: 154_200,
      items: [line(1000, 10_000)],
    })
    expect(equivalentOf(invoice)).toEqual({
      rate: '1 USD = 15.42 MVR',
      currency: 'MVR',
      rows: [
        { key: 'gst', label: 'GST in MVR', amountMinor: 12_336 },
        { key: 'total', label: 'Total in MVR', amountMinor: 166_536 },
      ],
    })
  })

  it('leaves out the GST row with No GST', () => {
    const invoice = invoiceWith({
      currency: 'USD',
      gst: null,
      mvrPerUsdE4: 154_250,
      items: [line(1000, 10_000)],
    })
    const summary = equivalentOf(invoice)
    expect(summary?.rate).toBe('1 USD = 15.425 MVR')
    expect(summary?.rows.map((row) => row.key)).toEqual(['total'])
  })

  it('is not shown without a rate, or on an MVR invoice that still holds one', () => {
    expect(equivalentOf(invoiceWith({ currency: 'USD' }))).toBeNull()
    expect(equivalentOf(invoiceWith({ currency: 'MVR', mvrPerUsdE4: 154_200 }))).toBeNull()
  })
})
