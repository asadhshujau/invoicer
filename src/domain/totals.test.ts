import { describe, expect, it } from 'vitest'
import { createBlankInvoice } from './defaults'
import { LIMITS, type Invoice } from './invoice'
import { parseInvoice } from './schema'
import { fullInvoice, invoiceWith, line, payment } from './test-fixtures'
import { computeTotals } from './totals'

const GST_8 = { preset: 'general', rateMilliPercent: 8_000 } as const
const GST_17 = { preset: 'tourism', rateMilliPercent: 17_000 } as const

describe('computeTotals: basics', () => {
  it('gives zeros for an empty invoice', () => {
    const t = computeTotals(createBlankInvoice())
    expect(t).toMatchObject({
      subtotalMinor: 0,
      discountMinor: 0,
      serviceChargeMinor: 0,
      gstMinor: 0,
      extraChargesMinor: 0,
      totalMinor: 0,
      paidMinor: 0,
      balanceDueMinor: 0,
      status: 'unpaid',
      paidOn: null,
      reportingEquivalent: null,
    })
  })

  it('adds GST at 8% to a simple invoice', () => {
    // 2 × 1,500.00 = 3,000.00; GST 240.00; total 3,240.00 (the PLAN.md §4.1 example)
    const t = computeTotals(invoiceWith({ items: [line(2_000, 150_000)], gst: GST_8 }))
    expect(t.lines[0]?.amountMinor).toBe(300_000)
    expect(t.subtotalMinor).toBe(300_000)
    expect(t.taxableMinor).toBe(300_000)
    expect(t.gstRateMilliPercent).toBe(8_000)
    expect(t.gstMinor).toBe(24_000)
    expect(t.totalMinor).toBe(324_000)
    expect(t.balanceDueMinor).toBe(324_000)
  })

  it('applies a custom rate', () => {
    const t = computeTotals(
      invoiceWith({
        items: [line(1_000, 100_000)],
        gst: { preset: 'custom', rateMilliPercent: 12_500 },
      }),
    )
    expect(t.gstMinor).toBe(12_500)
  })

  it('reports one amount per line, in order', () => {
    const items = [line(1_000, 100), line(3_000, 250)]
    const t = computeTotals(invoiceWith({ items }))
    expect(t.lines.map((l) => [l.id, l.amountMinor])).toEqual([
      [items[0]?.id, 100],
      [items[1]?.id, 750],
    ])
  })

  it('does not change the invoice it is given', () => {
    const invoice = fullInvoice()
    const copy = structuredClone(invoice)
    computeTotals(invoice)
    expect(invoice).toEqual(copy)
  })
})

describe('computeTotals: rounding at .5', () => {
  it('rounds each line half away from zero, before adding up', () => {
    // 1.5 × 0.01 = 0.015 → 0.02, twice. Rounding the sum instead would give 0.03.
    const t = computeTotals(invoiceWith({ items: [line(1_500, 1), line(1_500, 1)], gst: null }))
    expect(t.lines.map((l) => l.amountMinor)).toEqual([2, 2])
    expect(t.subtotalMinor).toBe(4)
  })

  it('rounds 2.5 laari up to 3, not to even', () => {
    const t = computeTotals(invoiceWith({ items: [line(2_500, 1)], gst: null }))
    expect(t.subtotalMinor).toBe(3)
  })

  it('rounds GST once, on the whole taxable amount', () => {
    // 17% of 0.50 = 0.085 → 0.09
    const t = computeTotals(invoiceWith({ items: [line(1_000, 50)], gst: GST_17 }))
    expect(t.gstMinor).toBe(9)
    expect(t.totalMinor).toBe(59)
  })

  it('does not round GST per line', () => {
    // Per line: 8% of 0.06 = 0.0048 → 0, three times = 0. Once: 8% of 0.18 = 0.0144 → 0.01.
    const t = computeTotals(
      invoiceWith({ items: [line(1_000, 6), line(1_000, 6), line(1_000, 6)], gst: GST_8 }),
    )
    expect(t.gstMinor).toBe(1)
  })

  it('rounds the discount and service charge once each', () => {
    // 2.5% of 0.20 = 0.005 → 0.01; then 10% of 0.19 = 0.019 → 0.02
    const t = computeTotals(
      invoiceWith({
        items: [line(1_000, 20)],
        discount: { kind: 'percent', value: 2_500 },
        serviceCharge: { rateMilliPercent: 10_000, gstApplies: true },
        gst: null,
      }),
    )
    expect(t.discountMinor).toBe(1)
    expect(t.serviceChargeMinor).toBe(2)
    expect(t.totalMinor).toBe(21)
  })
})

describe('computeTotals: discount, service charge and GST together', () => {
  // 1,000.00 + 500.00 = 1,500.00
  const base = (gstApplies: boolean): Invoice =>
    invoiceWith({
      items: [line(1_000, 100_000), line(1_000, 50_000)],
      discount: { kind: 'percent', value: 10_000 },
      serviceCharge: { rateMilliPercent: 10_000, gstApplies },
      gst: GST_8,
    })

  it('takes the discount first, then service charge on the discounted subtotal, then GST', () => {
    const t = computeTotals(base(true))
    expect(t.subtotalMinor).toBe(150_000)
    expect(t.discountMinor).toBe(15_000) // 10% of 1,500.00
    expect(t.netMinor).toBe(135_000)
    expect(t.serviceChargeMinor).toBe(13_500) // 10% of 1,350.00, not of 1,500.00
    expect(t.taxableMinor).toBe(148_500) // 1,350.00 + 135.00
    expect(t.gstMinor).toBe(11_880) // 8% of 1,485.00
    expect(t.totalMinor).toBe(160_380)
  })

  it('charges GST on the price alone when GST on service charge is off', () => {
    const t = computeTotals(base(false))
    expect(t.serviceChargeMinor).toBe(13_500)
    expect(t.taxableMinor).toBe(135_000)
    expect(t.gstMinor).toBe(10_800)
    expect(t.totalMinor).toBe(159_300)
  })

  it('applies a fixed discount', () => {
    const t = computeTotals(
      invoiceWith({
        items: [line(1_000, 100_000)],
        discount: { kind: 'fixed', value: 25_000 },
        gst: GST_8,
      }),
    )
    expect(t.discountMinor).toBe(25_000)
    expect(t.gstMinor).toBe(6_000) // 8% of 750.00
    expect(t.totalMinor).toBe(81_000)
  })

  it('never discounts more than the subtotal', () => {
    const t = computeTotals(
      invoiceWith({
        items: [line(1_000, 10_000)],
        discount: { kind: 'fixed', value: 50_000 },
        serviceCharge: { rateMilliPercent: 10_000, gstApplies: true },
        extraCharges: [{ id: 'g', label: 'Green tax', amountMinor: 600 }],
        gst: GST_8,
      }),
    )
    expect(t.discountMinor).toBe(10_000)
    expect(t.netMinor).toBe(0)
    expect(t.serviceChargeMinor).toBe(0)
    expect(t.gstMinor).toBe(0)
    expect(t.totalMinor).toBe(600)
  })

  it('handles a 100% discount', () => {
    const t = computeTotals(
      invoiceWith({ items: [line(1_000, 10_000)], discount: { kind: 'percent', value: 100_000 } }),
    )
    expect(t.netMinor).toBe(0)
    expect(t.totalMinor).toBe(0)
    expect(t.status).toBe('unpaid')
  })
})

describe('computeTotals: standard, zero-rated and exempt lines', () => {
  // Standard 1,000.00, zero-rated 300.00, exempt 200.00; discount 150.00; service charge 10%.
  const mixed = (gstApplies: boolean): Invoice =>
    invoiceWith({
      items: [
        line(1_000, 100_000),
        line(1_000, 30_000, 'zeroRated'),
        line(1_000, 20_000, 'exempt'),
      ],
      discount: { kind: 'fixed', value: 15_000 },
      serviceCharge: { rateMilliPercent: 10_000, gstApplies },
      gst: GST_8,
    })

  it('spreads the discount and service charge in proportion and taxes only the standard share', () => {
    const t = computeTotals(mixed(true))
    expect(t.subtotalMinor).toBe(150_000)
    expect(t.lines.map((l) => l.discountMinor)).toEqual([10_000, 3_000, 2_000])
    expect(t.netByTreatment).toEqual({ standard: 90_000, zeroRated: 27_000, exempt: 18_000 })
    expect(t.serviceChargeMinor).toBe(13_500)
    expect(t.serviceChargeByTreatment).toEqual({ standard: 9_000, zeroRated: 2_700, exempt: 1_800 })
    expect(t.zeroRatedMinor).toBe(27_000)
    expect(t.exemptMinor).toBe(18_000)
    expect(t.taxableMinor).toBe(99_000) // 900.00 + 90.00 service charge
    expect(t.gstMinor).toBe(7_920)
    expect(t.totalMinor).toBe(156_420) // 1,350.00 + 135.00 + 79.20
  })

  it('leaves the service charge share out of GST when the switch is off', () => {
    const t = computeTotals(mixed(false))
    expect(t.taxableMinor).toBe(90_000)
    expect(t.gstMinor).toBe(7_200)
    expect(t.totalMinor).toBe(155_700)
  })

  it('charges no GST when every line is zero-rated or exempt', () => {
    const t = computeTotals(
      invoiceWith({
        items: [line(1_000, 30_000, 'zeroRated'), line(1_000, 20_000, 'exempt')],
        gst: GST_8,
      }),
    )
    expect(t.gstMinor).toBe(0)
    expect(t.zeroRatedMinor).toBe(30_000)
    expect(t.exemptMinor).toBe(20_000)
    expect(t.totalMinor).toBe(50_000)
  })

  it('gives leftover laari to the largest remainder so the parts add up', () => {
    // 1.00 discount over three 1.00 lines: 0.34, 0.33, 0.33
    const t = computeTotals(
      invoiceWith({
        items: [line(1_000, 100), line(1_000, 100, 'zeroRated'), line(1_000, 100, 'exempt')],
        discount: { kind: 'fixed', value: 100 },
        gst: GST_8,
      }),
    )
    expect(t.lines.map((l) => l.discountMinor)).toEqual([34, 33, 33])
    expect(t.netByTreatment).toEqual({ standard: 66, zeroRated: 67, exempt: 67 })
    expect(t.gstMinor).toBe(5) // 8% of 0.66 = 0.0528
  })
})

describe('computeTotals: No GST', () => {
  it('charges no GST and hides the treatment rows, without changing the lines', () => {
    const invoice = invoiceWith({
      items: [
        line(1_000, 100_000),
        line(1_000, 30_000, 'zeroRated'),
        line(1_000, 20_000, 'exempt'),
      ],
      serviceCharge: { rateMilliPercent: 10_000, gstApplies: true },
      gst: null,
    })
    const t = computeTotals(invoice)
    expect(t.gstRateMilliPercent).toBeNull()
    expect(t.gstMinor).toBe(0)
    expect(t.taxableMinor).toBe(0)
    expect(t.zeroRatedMinor).toBe(0)
    expect(t.exemptMinor).toBe(0)
    expect(t.netByTreatment).toEqual({ standard: 150_000, zeroRated: 0, exempt: 0 })
    expect(t.totalMinor).toBe(165_000)
    expect(invoice.items.map((i) => i.gstTreatment)).toEqual(['standard', 'zeroRated', 'exempt'])
  })
})

describe('computeTotals: charges without GST', () => {
  it('adds them after GST, untaxed', () => {
    const t = computeTotals(
      invoiceWith({
        items: [line(1_000, 100_000)],
        extraCharges: [
          { id: 'a', label: 'Green tax', amountMinor: 600 },
          { id: 'b', label: 'Delivery', amountMinor: 400 },
        ],
        gst: GST_8,
      }),
    )
    expect(t.gstMinor).toBe(8_000)
    expect(t.extraChargesMinor).toBe(1_000)
    expect(t.totalMinor).toBe(109_000)
  })
})

describe('computeTotals: payments', () => {
  const owed = (payments: Invoice['payments']) =>
    computeTotals(invoiceWith({ items: [line(2_000, 150_000)], gst: GST_8, payments })) // 3,240.00

  it('is unpaid with no payments, or with only zero payments', () => {
    expect(owed([]).status).toBe('unpaid')
    expect(owed([payment('2026-12-03', 0)]).status).toBe('unpaid')
  })

  it('reduces the balance with a partial payment', () => {
    const t = owed([payment('2026-12-03', 100_000)])
    expect(t.paidMinor).toBe(100_000)
    expect(t.balanceDueMinor).toBe(224_000)
    expect(t.status).toBe('partiallyPaid')
    expect(t.paidOn).toBeNull()
  })

  it('is paid when the balance reaches zero, dated by the latest payment', () => {
    const t = owed([
      payment('2026-12-10', 100_000),
      payment('2026-12-05', 224_000),
      payment('2026-12-20', 0),
    ])
    expect(t.balanceDueMinor).toBe(0)
    expect(t.overpaidMinor).toBe(0)
    expect(t.status).toBe('paid')
    expect(t.paidOn).toBe('2026-12-10')
  })

  it('is paid when overpaid, and reports the excess', () => {
    const t = owed([payment('2026-12-03', 330_000)])
    expect(t.status).toBe('paid')
    expect(t.balanceDueMinor).toBe(0)
    expect(t.overpaidMinor).toBe(6_000)
  })

  it('becomes partly paid again when the total goes up after settling', () => {
    const payments = [payment('2026-12-03', 324_000)]
    expect(owed(payments).status).toBe('paid')
    const t = computeTotals(
      invoiceWith({ items: [line(2_000, 150_000), line(1_000, 10_000)], gst: GST_8, payments }),
    )
    expect(t.status).toBe('partiallyPaid')
    expect(t.balanceDueMinor).toBe(10_800)
  })

  it('is never paid when the total is zero', () => {
    const t = computeTotals(invoiceWith({ payments: [payment('2026-12-03', 500)] }))
    expect(t.status).toBe('unpaid')
    expect(t.overpaidMinor).toBe(500)
  })
})

describe('computeTotals: currency', () => {
  it('never converts the numbers when the currency changes', () => {
    const mvr = fullInvoice()
    const a = computeTotals(mvr)
    const b = computeTotals({ ...mvr, currency: 'USD' })
    expect(b.currency).toBe('USD')
    expect({ ...b, currency: 'MVR' }).toEqual(a)
  })

  it('shows the GST and total in MVR for a USD invoice with a rate', () => {
    // $100.00 + GST $8.00 = $108.00, at 15.42
    const t = computeTotals(
      invoiceWith({
        items: [line(1_000, 10_000)],
        gst: GST_8,
        currency: 'USD',
        mvrPerUsdE4: 154_200,
      }),
    )
    expect(t.reportingEquivalent).toEqual({
      currency: 'MVR',
      gstMinor: 12_336,
      totalMinor: 166_536,
    })
  })

  it('shows no MVR equivalent without a rate, or on an MVR invoice', () => {
    expect(
      computeTotals(invoiceWith({ items: [line(1_000, 10_000)], currency: 'USD' }))
        .reportingEquivalent,
    ).toBeNull()
    expect(
      computeTotals(invoiceWith({ items: [line(1_000, 10_000)], mvrPerUsdE4: 154_200 }))
        .reportingEquivalent,
    ).toBeNull()
  })
})

describe('computeTotals: invariants', () => {
  it('always adds up, for many generated invoices', () => {
    let seed = 7
    const random = (max: number) => {
      seed = (seed * 48_271) % 2_147_483_647
      return seed % max
    }
    const treatments = ['standard', 'zeroRated', 'exempt'] as const
    for (let run = 0; run < 300; run++) {
      const invoice = invoiceWith({
        items: Array.from({ length: 1 + random(15) }, () =>
          line(random(20_000), random(5_000_000), treatments[random(3)]),
        ),
        discount:
          random(3) === 0
            ? null
            : random(2) === 0
              ? { kind: 'percent', value: random(100_001) }
              : { kind: 'fixed', value: random(10_000_000) },
        serviceCharge:
          random(2) === 0
            ? null
            : { rateMilliPercent: random(25_000), gstApplies: random(2) === 0 },
        gst: random(4) === 0 ? null : { preset: 'custom', rateMilliPercent: random(30_000) },
        extraCharges:
          random(2) === 0 ? [] : [{ id: 'x', label: 'x', amountMinor: random(100_000) }],
      })
      const t = computeTotals(invoice)
      const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

      expect(total(t.lines.map((l) => l.amountMinor))).toBe(t.subtotalMinor)
      expect(total(t.lines.map((l) => l.discountMinor))).toBe(t.discountMinor)
      expect(total(t.lines.map((l) => l.serviceChargeMinor))).toBe(t.serviceChargeMinor)
      expect(total(Object.values(t.netByTreatment))).toBe(t.netMinor)
      expect(total(Object.values(t.serviceChargeByTreatment))).toBe(t.serviceChargeMinor)
      expect(t.netMinor).toBe(t.subtotalMinor - t.discountMinor)
      expect(t.totalMinor).toBe(
        t.netMinor + t.serviceChargeMinor + t.gstMinor + t.extraChargesMinor,
      )
      t.lines.forEach((l) => {
        expect(l.discountMinor).toBeGreaterThanOrEqual(0)
        expect(l.discountMinor).toBeLessThanOrEqual(l.amountMinor)
      })
      expect(t.netMinor).toBeGreaterThanOrEqual(0)
    }
  })

  it('stays exact at the limits the schema allows', () => {
    const max = LIMITS.amountMinor
    const invoice = invoiceWith({
      items: Array.from({ length: LIMITS.items }, () => line(1_000, max)),
      serviceCharge: { rateMilliPercent: LIMITS.rateMilliPercent, gstApplies: true },
      gst: { preset: 'custom', rateMilliPercent: LIMITS.rateMilliPercent },
      extraCharges: Array.from({ length: LIMITS.extraCharges }, (_, i) => ({
        id: `c${i}`,
        label: 'Charge',
        amountMinor: max,
      })),
      currency: 'USD',
      mvrPerUsdE4: LIMITS.mvrPerUsdE4,
    })
    expect(parseInvoice(invoice).ok).toBe(true)

    const t = computeTotals(invoice)
    const subtotal = LIMITS.items * max
    expect(t.subtotalMinor).toBe(subtotal)
    expect(t.serviceChargeMinor).toBe(subtotal)
    expect(t.gstMinor).toBe(2 * subtotal)
    expect(t.totalMinor).toBe(4 * subtotal + LIMITS.extraCharges * max)
    expect(t.reportingEquivalent?.totalMinor).toBe(t.totalMinor * 100)
    expect(Number.isSafeInteger(t.reportingEquivalent?.totalMinor)).toBe(true)
  })
})
