import { createLineItem } from './defaults'
import { newId } from './ids'
import type { Invoice, LineItem, Party } from './invoice'
import { LIMITS } from './invoice'
import { lineAmount } from './money'

/**
 * True when a quantity and unit price are within LIMITS, including the line amount
 * they make. The editor checks this before a change reaches the invoice, because the
 * schema would refuse to store a line that breaks it.
 */
export function lineFitsLimits(quantityMilli: number, unitPriceMinor: number): boolean {
  const inRange = (value: number, max: number) =>
    Number.isSafeInteger(value) && value >= 0 && value <= max
  if (!inRange(quantityMilli, LIMITS.quantityMilli)) return false
  if (!inRange(unitPriceMinor, LIMITS.amountMinor)) return false
  try {
    return lineAmount(quantityMilli, unitPriceMinor) <= LIMITS.amountMinor
  } catch {
    // lineAmount throws when the product is beyond a safe integer: far over the limit.
    return false
  }
}

/** A copy of a line under a new id. */
export function duplicateLineItem(line: LineItem): LineItem {
  return { ...line, id: newId() }
}

/** True for a line nobody has typed into yet. */
export function isBlankLine(line: LineItem): boolean {
  const blank = createLineItem()
  return (
    line.description === blank.description &&
    line.details === blank.details &&
    line.quantityMilli === blank.quantityMilli &&
    line.unitPriceMinor === blank.unitPriceMinor &&
    line.gstTreatment === blank.gstTreatment
  )
}

/** True for a party with nothing filled in: no text and no logo. Left off the page. */
export function isBlankParty(party: Party): boolean {
  const { logoAssetId, ...text } = party
  return logoAssetId === null && Object.values(text).every((value) => value.trim() === '')
}

/**
 * True for an invoice nobody has started filling in: neither party and no line. Its page
 * shows only the title, the dates and zero totals, so Preview and Save PDF say so.
 */
export function isBlankInvoice(invoice: Invoice): boolean {
  return isBlankParty(invoice.from) && isBlankParty(invoice.to) && invoice.items.every(isBlankLine)
}
