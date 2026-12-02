import { compareIsoDates } from './dates'
import { newId } from './ids'
import type { Payment } from './invoice'
import { sum } from './money'

/** Always worked out from the numbers, never stored (PLAN.md §4.6). */
export type PaymentStatus = 'unpaid' | 'partiallyPaid' | 'paid'

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  partiallyPaid: 'Partially paid',
  paid: 'Paid',
}

export interface PaymentSummary {
  paidMinor: number
  balanceDueMinor: number
  overpaidMinor: number
  status: PaymentStatus
  paidOn: string | null
}

/**
 * Paid exactly when the balance due is zero and the total is above zero, so a blank
 * invoice is never stamped PAID. An overpaid invoice is paid, with the excess reported
 * separately.
 */
export function paymentSummary(payments: readonly Payment[], totalMinor: number): PaymentSummary {
  const paidMinor = sum(payments.map((p) => p.amountMinor))
  const balanceDueMinor = Math.max(0, totalMinor - paidMinor)
  const overpaidMinor = Math.max(0, paidMinor - totalMinor)

  let status: PaymentStatus = 'unpaid'
  if (totalMinor > 0 && balanceDueMinor === 0) status = 'paid'
  else if (paidMinor > 0 && balanceDueMinor > 0) status = 'partiallyPaid'

  return {
    paidMinor,
    balanceDueMinor,
    overpaidMinor,
    status,
    paidOn: status === 'paid' ? latestPaymentDate(payments) : null,
  }
}

function latestPaymentDate(payments: readonly Payment[]): string | null {
  let latest: string | null = null
  for (const p of payments) {
    if (p.amountMinor > 0 && (latest === null || compareIsoDates(p.date, latest) > 0)) {
      latest = p.date
    }
  }
  return latest
}

export function createPayment(date: string, amountMinor = 0): Payment {
  return { id: newId(), date, amountMinor, note: '', settling: false }
}

/**
 * True when a payment is larger than what was owed before it, so it can be flagged
 * inline. `otherPaymentsMinor` is the sum of every other payment on the invoice.
 */
export function exceedsBalance(
  amountMinor: number,
  totalMinor: number,
  otherPaymentsMinor: number,
): boolean {
  return amountMinor > Math.max(0, totalMinor - otherPaymentsMinor)
}

/**
 * "Mark as paid": one settling payment for whatever is still owed, dated today.
 * Returns the payments unchanged when nothing is owed.
 */
export function markAsPaid(
  payments: readonly Payment[],
  totalMinor: number,
  today: string,
): Payment[] {
  const { balanceDueMinor } = paymentSummary(payments, totalMinor)
  if (balanceDueMinor === 0) return [...payments]
  return [...payments, { ...createPayment(today, balanceDueMinor), settling: true }]
}

/** "Mark as unpaid": removes the payments that "Mark as paid" added. */
export function markAsUnpaid(payments: readonly Payment[]): Payment[] {
  return payments.filter((p) => !p.settling)
}

/** Whether "Mark as unpaid" has anything to take back. */
export function hasSettlingPayment(payments: readonly Payment[]): boolean {
  return payments.some((p) => p.settling)
}
