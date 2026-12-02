import { canShowReportingEquivalent, REPORTING_CURRENCY, toReportingCurrency } from './currency'
import type { CurrencyCode, GstTreatment, Invoice } from './invoice'
import { allocate, lineAmount, percentOf, sum } from './money'
import { paymentSummary, type PaymentStatus } from './payments'

export interface LineTotals {
  id: string
  /** Quantity × unit price, rounded. */
  amountMinor: number
  /** This line's share of the discount. */
  discountMinor: number
  /** This line's share of the service charge. */
  serviceChargeMinor: number
}

/** Amounts per GST treatment. Each set adds up to its overall amount. */
export type ByTreatment = Record<GstTreatment, number>

export interface Totals {
  currency: CurrencyCode
  lines: LineTotals[]
  subtotalMinor: number
  discountMinor: number
  /** Subtotal less discount. */
  netMinor: number
  serviceChargeMinor: number
  /** Line amounts after discount, by treatment. All standard when GST is off. */
  netByTreatment: ByTreatment
  serviceChargeByTreatment: ByTreatment
  /**
   * Values for the "Zero-rated" and "Exempt" rows: those lines after discount. Zero
   * when GST is off, because those rows are not shown then.
   */
  zeroRatedMinor: number
  exemptMinor: number
  /** null when GST is off. */
  gstRateMilliPercent: number | null
  /** The amount GST is charged on. */
  taxableMinor: number
  gstMinor: number
  extraChargesMinor: number
  totalMinor: number
  paidMinor: number
  /** Never negative: an overpayment shows in overpaidMinor instead. */
  balanceDueMinor: number
  overpaidMinor: number
  status: PaymentStatus
  /** The date of the final payment, for the PAID stamp. null unless paid. */
  paidOn: string | null
  /** Shown under a foreign-currency invoice when an exchange rate is set. */
  reportingEquivalent: { currency: CurrencyCode; gstMinor: number; totalMinor: number } | null
}

function byTreatment(treatments: readonly GstTreatment[], amounts: readonly number[]): ByTreatment {
  const result: ByTreatment = { standard: 0, zeroRated: 0, exempt: 0 }
  treatments.forEach((treatment, i) => {
    result[treatment] += amounts[i] ?? 0
  })
  return result
}

/**
 * Every calculated number on the sheet, in the order of PLAN.md §4.5:
 *
 * 1. Line amount = quantity × unit price, rounded per line.
 * 2. Subtotal = sum of line amounts.
 * 3. Discount, rounded once, spread across lines in proportion.
 * 4. Service charge on the discounted subtotal, rounded once, spread the same way.
 * 5. GST = rate × the standard-rated share of the discounted subtotal, plus that share
 *    of the service charge when "Charge GST on service charge" is on. Rounded once.
 * 6. Charges without GST.
 * 7. Total.
 * 8. Amount paid and balance due.
 *
 * Expects an invoice that has passed the schema, so amounts are non-negative and within
 * LIMITS.
 */
export function computeTotals(invoice: Invoice): Totals {
  const gstOn = invoice.gst !== null
  // With GST off, treatments are kept on the lines but play no part.
  const treatments = invoice.items.map((item) => (gstOn ? item.gstTreatment : 'standard'))

  // 1–2
  const amounts = invoice.items.map((item) => lineAmount(item.quantityMilli, item.unitPriceMinor))
  const subtotalMinor = sum(amounts)

  // 3
  let discountMinor = 0
  if (invoice.discount) {
    discountMinor =
      invoice.discount.kind === 'percent'
        ? percentOf(subtotalMinor, invoice.discount.value)
        : invoice.discount.value
    discountMinor = Math.min(discountMinor, subtotalMinor)
  }
  const lineDiscounts = allocate(discountMinor, amounts)
  const lineNets = amounts.map((amount, i) => amount - (lineDiscounts[i] ?? 0))
  const netMinor = subtotalMinor - discountMinor

  // 4
  const serviceChargeMinor = invoice.serviceCharge
    ? percentOf(netMinor, invoice.serviceCharge.rateMilliPercent)
    : 0
  const lineServiceCharges = allocate(serviceChargeMinor, lineNets)

  const netByTreatment = byTreatment(treatments, lineNets)
  const serviceChargeByTreatment = byTreatment(treatments, lineServiceCharges)

  // 5
  let taxableMinor = 0
  let gstMinor = 0
  if (invoice.gst) {
    taxableMinor =
      netByTreatment.standard +
      (invoice.serviceCharge?.gstApplies ? serviceChargeByTreatment.standard : 0)
    gstMinor = percentOf(taxableMinor, invoice.gst.rateMilliPercent)
  }

  // 6–7
  const extraChargesMinor = sum(invoice.extraCharges.map((charge) => charge.amountMinor))
  const totalMinor = netMinor + serviceChargeMinor + gstMinor + extraChargesMinor

  // 8
  const payment = paymentSummary(invoice.payments, totalMinor)

  const rate = invoice.mvrPerUsdE4
  const reportingEquivalent =
    rate !== null && canShowReportingEquivalent(invoice.currency)
      ? {
          currency: REPORTING_CURRENCY,
          gstMinor: toReportingCurrency(gstMinor, invoice.currency, rate),
          totalMinor: toReportingCurrency(totalMinor, invoice.currency, rate),
        }
      : null

  return {
    currency: invoice.currency,
    lines: invoice.items.map((item, i) => ({
      id: item.id,
      amountMinor: amounts[i] ?? 0,
      discountMinor: lineDiscounts[i] ?? 0,
      serviceChargeMinor: lineServiceCharges[i] ?? 0,
    })),
    subtotalMinor,
    discountMinor,
    netMinor,
    serviceChargeMinor,
    netByTreatment,
    serviceChargeByTreatment,
    zeroRatedMinor: gstOn ? netByTreatment.zeroRated : 0,
    exemptMinor: gstOn ? netByTreatment.exempt : 0,
    gstRateMilliPercent: invoice.gst?.rateMilliPercent ?? null,
    taxableMinor,
    gstMinor,
    extraChargesMinor,
    totalMinor,
    ...payment,
    reportingEquivalent,
  }
}
