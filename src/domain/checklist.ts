import { isIsoDate } from './dates'
import type { Invoice } from './invoice'

/**
 * The GST checklist (PLAN.md §4.5): the details a tax invoice usually carries, each
 * ticked or "not filled in". A reminder only; it never blocks anything.
 */

/** Where the person is taken when they choose an item. */
export type ChecklistField =
  | 'from.name'
  | 'from.address'
  | 'from.tin'
  | 'to.name'
  | 'to.address'
  | 'number'
  | 'issueDate'
  | 'items'

export interface ChecklistItem {
  field: ChecklistField
  label: string
  done: boolean
}

const filled = (value: string): boolean => value.trim() !== ''

/** Empty when GST is off, because the checklist is hidden then. */
export function gstChecklist(invoice: Invoice): ChecklistItem[] {
  if (!invoice.gst) return []
  return [
    { field: 'from.name', label: 'Your business name', done: filled(invoice.from.name) },
    { field: 'from.address', label: 'Your address', done: filled(invoice.from.address) },
    { field: 'from.tin', label: 'Your TIN', done: filled(invoice.from.tin) },
    { field: 'to.name', label: 'Client name', done: filled(invoice.to.name) },
    { field: 'to.address', label: 'Client address', done: filled(invoice.to.address) },
    { field: 'number', label: 'Invoice number', done: filled(invoice.number) },
    { field: 'issueDate', label: 'Invoice date', done: isIsoDate(invoice.issueDate) },
    {
      field: 'items',
      label: 'At least one described line',
      done: invoice.items.some((item) => filled(item.description)),
    },
  ]
}
