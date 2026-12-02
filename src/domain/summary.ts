import { GST_TREATMENTS } from './gst'
import type { Invoice } from './invoice'
import { formatPercent } from './money'
import type { Totals } from './totals'

/**
 * The rows of the totals block, in the order of PLAN.md §4.5. Shared by the editing
 * view and the paged view so both show the same rows. Optional rows appear only when
 * they apply.
 */

/** `balance` is the balance due: the figure the client acts on, so it stands out. */
export type SummaryRowKind = 'amount' | 'deduction' | 'total' | 'balance'

export interface SummaryRow {
  key: string
  label: string
  /** Always zero or positive; a deduction is shown with a minus sign. */
  amountMinor: number
  kind: SummaryRowKind
}

export function summaryRows(invoice: Invoice, totals: Totals): SummaryRow[] {
  const rows: SummaryRow[] = [
    { key: 'subtotal', label: 'Subtotal', amountMinor: totals.subtotalMinor, kind: 'amount' },
  ]

  if (invoice.discount) {
    const label =
      invoice.discount.kind === 'percent'
        ? `Discount ${formatPercent(invoice.discount.value)}`
        : 'Discount'
    rows.push({ key: 'discount', label, amountMinor: totals.discountMinor, kind: 'deduction' })
  }

  if (invoice.serviceCharge) {
    rows.push({
      key: 'serviceCharge',
      label: `Service charge ${formatPercent(invoice.serviceCharge.rateMilliPercent)}`,
      amountMinor: totals.serviceChargeMinor,
      kind: 'amount',
    })
  }

  if (invoice.gst) {
    for (const treatment of ['zeroRated', 'exempt'] as const) {
      if (invoice.items.some((item) => item.gstTreatment === treatment)) {
        rows.push({
          key: treatment,
          label: GST_TREATMENTS[treatment].label,
          amountMinor: treatment === 'zeroRated' ? totals.zeroRatedMinor : totals.exemptMinor,
          kind: 'amount',
        })
      }
    }
    rows.push({
      key: 'gst',
      label: `GST ${formatPercent(invoice.gst.rateMilliPercent)}`,
      amountMinor: totals.gstMinor,
      kind: 'amount',
    })
  }

  for (const charge of invoice.extraCharges) {
    rows.push({
      key: `charge:${charge.id}`,
      label: charge.label.trim() || 'Charge',
      amountMinor: charge.amountMinor,
      kind: 'amount',
    })
  }

  rows.push({
    key: 'total',
    label: `Total (${invoice.currency})`,
    amountMinor: totals.totalMinor,
    kind: 'total',
  })

  // Shown as soon as there is a payment (PLAN.md §4.6).
  if (invoice.payments.length > 0) {
    rows.push(
      { key: 'paid', label: 'Amount paid', amountMinor: totals.paidMinor, kind: 'amount' },
      {
        key: 'balance',
        label: 'Balance due',
        amountMinor: totals.balanceDueMinor,
        kind: 'balance',
      },
    )
  }
  return rows
}
