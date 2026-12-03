import { DEFAULT_CURRENCY } from './currency'
import { DEFAULT_PAYMENT_TERMS, dueDateForTerms, todayIso } from './dates'
import { DEFAULT_GST, defaultTitle } from './gst'
import { newId } from './ids'
import type { Appearance, Invoice, LineItem, Party } from './invoice'
import { SCHEMA_VERSION } from './invoice'
import { FIRST_INVOICE_NUMBER, nextInvoiceNumber } from './numbering'

/** The sheet's brand colour until one is chosen: a deep indigo with AA contrast on white. */
export const DEFAULT_ACCENT = '#3046b3'

export const DEFAULT_APPEARANCE: Appearance = {
  template: 'classic',
  accent: DEFAULT_ACCENT,
  pageSize: 'a4',
}

export function createBlankParty(): Party {
  return { name: '', address: '', tin: '', email: '', phone: '', logoAssetId: null }
}

/** A new line: quantity 1, no price yet, standard GST. */
export function createLineItem(): LineItem {
  return {
    id: newId(),
    description: '',
    details: '',
    quantityMilli: 1000,
    unitPriceMinor: 0,
    gstTreatment: 'standard',
  }
}

export interface BlankInvoiceOptions {
  now?: Date
  number?: string
}

/**
 * The first-visit invoice (PLAN.md §8): MVR, GST at 8%, today's date, one empty line,
 * service charge and discount off.
 */
export function createBlankInvoice({
  now = new Date(),
  number = FIRST_INVOICE_NUMBER,
}: BlankInvoiceOptions = {}): Invoice {
  const issueDate = todayIso(now)
  const timestamp = now.toISOString()
  const gst = { ...DEFAULT_GST }
  return {
    id: newId(),
    schemaVersion: SCHEMA_VERSION,
    title: defaultTitle(gst),
    number,
    issueDate,
    paymentTerms: DEFAULT_PAYMENT_TERMS,
    dueDate: dueDateForTerms(issueDate, DEFAULT_PAYMENT_TERMS, null),
    reference: '',
    from: createBlankParty(),
    to: createBlankParty(),
    items: [createLineItem()],
    currency: DEFAULT_CURRENCY,
    mvrPerUsdE4: null,
    discount: null,
    serviceCharge: null,
    gst,
    extraCharges: [],
    payments: [],
    notes: '',
    paymentDetails: '',
    terms: '',
    signature: null,
    appearance: { ...DEFAULT_APPEARANCE },
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

export interface NextInvoiceOptions {
  /** The "Keep my business details" checkbox (PLAN.md §4.8). */
  keepDetails: boolean
  /** The "Keep client details" checkbox, for another invoice to the same client. */
  keepClient: boolean
  /** The new invoice's number; by default the one after the previous invoice's. */
  number?: string
  now?: Date
}

/**
 * The invoice New starts (PLAN.md §4.8): a new record, dated today, whose number follows
 * the previous one whatever else is kept, so numbers are not reused.
 * With keepDetails, it keeps the seller (with their logo), the signature, the currency,
 * GST and service-charge settings, payment details, terms and appearance; the title
 * follows the kept GST setting. With keepClient, it keeps the client's details.
 * Everything else starts blank: lines, payments, notes, reference, discount, charges
 * without GST, the exchange rate and the payment terms. Nothing is shared with
 * `previous`.
 */
export function createNextInvoice(
  previous: Invoice,
  { keepDetails, keepClient, number, now = new Date() }: NextInvoiceOptions,
): Invoice {
  const next = createBlankInvoice({ now, number: number ?? nextInvoiceNumber(previous.number) })
  if (keepClient) next.to = { ...previous.to, logoAssetId: null }
  if (!keepDetails) return next

  const gst = previous.gst && { ...previous.gst }
  return {
    ...next,
    from: { ...previous.from },
    signature: previous.signature && { ...previous.signature },
    currency: previous.currency,
    gst,
    title: defaultTitle(gst),
    serviceCharge: previous.serviceCharge && { ...previous.serviceCharge },
    paymentDetails: previous.paymentDetails,
    terms: previous.terms,
    appearance: { ...previous.appearance },
  }
}

/**
 * Duplicate (PLAN.md §4.14): a copy of an invoice as a new one, under the given number
 * and dated today, its due date following its payment terms. Everything on it is kept
 * (the client, lines, notes, settings and images) apart from the payments, so the copy
 * starts unpaid. Its lines get new ids. Nothing is shared with `source`.
 */
export function createDuplicateInvoice(
  source: Invoice,
  { number, now = new Date() }: { number: string; now?: Date },
): Invoice {
  const copy = structuredClone(source)
  const issueDate = todayIso(now)
  const timestamp = now.toISOString()
  return {
    ...copy,
    id: newId(),
    number,
    issueDate,
    dueDate: dueDateForTerms(issueDate, copy.paymentTerms, copy.dueDate),
    items: copy.items.map((item) => ({ ...item, id: newId() })),
    extraCharges: copy.extraCharges.map((charge) => ({ ...charge, id: newId() })),
    payments: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}
