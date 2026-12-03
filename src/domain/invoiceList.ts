import { compareIsoDates, isOverdue } from './dates'
import type { CurrencyCode, Invoice } from './invoice'
import { computeTotals } from './totals'

/**
 * The invoice list (PLAN.md §4.14): one line per stored invoice, newest first, with its
 * client, total and where it stands.
 */

/** Where an invoice stands, for the list. Unpaid and blank invoices show nothing. */
export type InvoiceStatus = 'paid' | 'overdue' | 'partlyPaid' | 'unpaid' | 'blank'

export interface InvoiceSummary {
  id: string
  number: string
  client: string
  issueDate: string
  createdAt: string
  totalMinor: number
  balanceDueMinor: number
  currency: CurrencyCode
  status: InvoiceStatus
}

export function summarizeInvoice(invoice: Invoice, today: string): InvoiceSummary {
  const totals = computeTotals(invoice)
  let status: InvoiceStatus = 'unpaid'
  if (totals.totalMinor === 0) status = 'blank'
  else if (totals.status === 'paid') status = 'paid'
  else if (isOverdue(invoice.dueDate, totals.balanceDueMinor, today)) status = 'overdue'
  else if (totals.paidMinor > 0) status = 'partlyPaid'
  return {
    id: invoice.id,
    number: invoice.number.trim(),
    client: invoice.to.name.trim(),
    issueDate: invoice.issueDate,
    createdAt: invoice.createdAt,
    totalMinor: totals.totalMinor,
    balanceDueMinor: totals.balanceDueMinor,
    currency: invoice.currency,
    status,
  }
}

/** Newest first: by invoice date, then by when it was made. */
export function sortSummaries(list: readonly InvoiceSummary[]): InvoiceSummary[] {
  return [...list].sort(
    (a, b) =>
      compareIsoDates(b.issueDate, a.issueDate) ||
      (b.createdAt > a.createdAt ? 1 : b.createdAt < a.createdAt ? -1 : 0),
  )
}

/** Whether an invoice matches what was typed in the list's search box: its number or client. */
export function summaryMatches(summary: InvoiceSummary, query: string): boolean {
  const words = query.toLocaleLowerCase('en').split(/\s+/).filter(Boolean)
  const text = `${summary.number} ${summary.client}`.toLocaleLowerCase('en')
  return words.every((word) => text.includes(word))
}
