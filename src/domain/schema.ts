import * as v from 'valibot'
import { CURRENCY_CODES } from './currency'
import { isIsoDate } from './dates'
import type { Invoice } from './invoice'
import { LIMITS, SCHEMA_VERSION } from './invoice'
import { lineAmount } from './money'

/**
 * Validation for invoices read from storage or a backup file, so nothing malformed
 * reaches the store. It checks shape and the bounds in LIMITS, never tax rules: the app
 * accepts any invoice. Records of older versions are migrated before they get here.
 */

const text = v.pipe(v.string(), v.maxLength(LIMITS.textLength))
const id = v.pipe(v.string(), v.minLength(1), v.maxLength(100))
const isoDate = v.pipe(v.string(), v.check(isIsoDate, 'Expected a date as yyyy-mm-dd'))
const timestamp = v.pipe(v.string(), v.isoTimestamp())
const boundedInt = (max: number) =>
  v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(max))
const amount = boundedInt(LIMITS.amountMinor)
const rate = boundedInt(LIMITS.rateMilliPercent)

function uniqueIds(list: readonly { id: string }[]): boolean {
  return new Set(list.map((entry) => entry.id)).size === list.length
}

const PartySchema = v.object({
  name: text,
  address: text,
  tin: text,
  email: text,
  phone: text,
  logoAssetId: v.nullable(id),
})

const LineItemSchema = v.pipe(
  v.object({
    id,
    description: text,
    details: text,
    quantityMilli: boundedInt(LIMITS.quantityMilli),
    unitPriceMinor: amount,
    gstTreatment: v.picklist(['standard', 'zeroRated', 'exempt']),
  }),
  v.check(
    // A bad quantity or price is already reported above, and would make lineAmount throw.
    (item) =>
      !Number.isSafeInteger(item.quantityMilli) ||
      !Number.isSafeInteger(item.unitPriceMinor) ||
      lineAmount(item.quantityMilli, item.unitPriceMinor) <= LIMITS.amountMinor,
    'Line amount is too large',
  ),
)

const PaymentSchema = v.object({
  id,
  date: isoDate,
  amountMinor: amount,
  note: text,
  settling: v.boolean(),
})

const ExtraChargeSchema = v.object({ id, label: text, amountMinor: amount })

const DiscountSchema = v.variant('kind', [
  v.object({ kind: v.literal('percent'), value: rate }),
  v.object({ kind: v.literal('fixed'), value: amount }),
])

export const InvoiceSchema = v.object({
  id,
  schemaVersion: v.literal(SCHEMA_VERSION),
  title: text,
  number: text,
  issueDate: isoDate,
  paymentTerms: v.picklist(['receipt', 'net7', 'net15', 'net30', 'custom']),
  dueDate: v.nullable(isoDate),
  reference: text,
  from: PartySchema,
  to: PartySchema,
  items: v.pipe(
    v.array(LineItemSchema),
    v.minLength(1),
    v.maxLength(LIMITS.items),
    v.check((list) => uniqueIds(list), 'Duplicate id'),
  ),
  currency: v.picklist(CURRENCY_CODES),
  mvrPerUsdE4: v.nullable(v.pipe(boundedInt(LIMITS.mvrPerUsdE4), v.minValue(1))),
  discount: v.nullable(DiscountSchema),
  serviceCharge: v.nullable(v.object({ rateMilliPercent: rate, gstApplies: v.boolean() })),
  gst: v.nullable(
    v.object({ preset: v.picklist(['general', 'tourism', 'custom']), rateMilliPercent: rate }),
  ),
  extraCharges: v.pipe(
    v.array(ExtraChargeSchema),
    v.maxLength(LIMITS.extraCharges),
    v.check((list) => uniqueIds(list), 'Duplicate id'),
  ),
  payments: v.pipe(
    v.array(PaymentSchema),
    v.maxLength(LIMITS.payments),
    v.check((list) => uniqueIds(list), 'Duplicate id'),
  ),
  notes: text,
  paymentDetails: text,
  terms: text,
  signature: v.nullable(v.object({ assetId: id, signerName: text })),
  appearance: v.object({
    template: v.picklist(['classic', 'modern', 'minimal']),
    accent: v.pipe(v.string(), v.hexColor(), v.length(7)),
    pageSize: v.picklist(['a4', 'letter']),
  }),
  createdAt: timestamp,
  updatedAt: timestamp,
}) satisfies v.GenericSchema<unknown, Invoice>

export type ParseResult = { ok: true; invoice: Invoice } | { ok: false; issues: string[] }

/** Validates an unknown value as a current-version invoice. Unknown keys are dropped. */
export function parseInvoice(input: unknown): ParseResult {
  const result = v.safeParse(InvoiceSchema, input)
  if (result.success) return { ok: true, invoice: result.output }
  return {
    ok: false,
    issues: result.issues.map((issue) => {
      const path = v.getDotPath(issue)
      return path ? `${path}: ${issue.message}` : issue.message
    }),
  }
}

/**
 * True when two invoices hold exactly the same data, whatever order their fields were
 * set in: both are read through the schema, which writes every field in one order. An
 * invoice the schema refuses is never the same as anything.
 */
export function sameInvoice(a: Invoice, b: Invoice): boolean {
  const [first, second] = [parseInvoice(a), parseInvoice(b)]
  return first.ok && second.ok && JSON.stringify(first.invoice) === JSON.stringify(second.invoice)
}
