/**
 * The stored shape of an invoice (PLAN.md §5.2). This is a contract with data already
 * saved in people's browsers: any change bumps SCHEMA_VERSION and adds a migration.
 *
 * Units: money is integer minor units (laari, cents); quantities are thousandths;
 * percentages are thousandths of a percent (8% = 8000); exchange rates are × 10 000.
 */

export const SCHEMA_VERSION = 1

export type CurrencyCode = 'MVR' | 'USD'
export type GstTreatment = 'standard' | 'zeroRated' | 'exempt'
export type GstPreset = 'general' | 'tourism' | 'custom'
export type PaymentTerms = 'receipt' | 'net7' | 'net15' | 'net30' | 'custom'
export type TemplateName = 'classic' | 'modern' | 'minimal'
export type PageSize = 'a4' | 'letter'

export interface Party {
  name: string
  address: string
  tin: string
  email: string
  phone: string
  /** The seller's logo. Always null for the client (see dropClientLogo). */
  logoAssetId: string | null
}

export interface LineItem {
  id: string
  description: string
  details: string
  quantityMilli: number
  /** Excluding GST. */
  unitPriceMinor: number
  gstTreatment: GstTreatment
}

export interface Payment {
  id: string
  /** ISO date, yyyy-mm-dd. */
  date: string
  amountMinor: number
  note: string
  /** True when added by "Mark as paid", so "Mark as unpaid" can take it back. */
  settling: boolean
}

/** `value` is milli-percent for 'percent' and minor units for 'fixed'. */
export interface Discount {
  kind: 'percent' | 'fixed'
  value: number
}

export interface ServiceCharge {
  rateMilliPercent: number
  /** "Charge GST on service charge". */
  gstApplies: boolean
}

export interface Gst {
  preset: GstPreset
  rateMilliPercent: number
}

/** A charge added after GST, with no GST on it (for example Green Tax). */
export interface ExtraCharge {
  id: string
  label: string
  amountMinor: number
}

export interface Signature {
  assetId: string
  signerName: string
}

export interface Appearance {
  template: TemplateName
  /** `#rrggbb`. */
  accent: string
  pageSize: PageSize
}

export interface Invoice {
  id: string
  schemaVersion: number
  title: string
  number: string
  /** ISO date, yyyy-mm-dd. */
  issueDate: string
  paymentTerms: PaymentTerms
  /** ISO date, yyyy-mm-dd. */
  dueDate: string | null
  reference: string
  from: Party
  to: Party
  items: LineItem[]
  currency: CurrencyCode
  /** MVR per USD × 10 000. Set only when "Show MVR equivalent" is on. */
  mvrPerUsdE4: number | null
  discount: Discount | null
  serviceCharge: ServiceCharge | null
  /** null means No GST. */
  gst: Gst | null
  extraCharges: ExtraCharge[]
  payments: Payment[]
  notes: string
  paymentDetails: string
  terms: string
  signature: Signature | null
  appearance: Appearance
  /** ISO timestamp. */
  createdAt: string
  /** ISO timestamp. */
  updatedAt: string
}

/**
 * Upper bounds for what an invoice may hold. They are generous for a real invoice and
 * chosen so that every calculated number, including the MVR equivalent at the highest
 * exchange rate, stays below Number.MAX_SAFE_INTEGER. The schema enforces them.
 * All amounts are zero or positive.
 */
export const LIMITS = {
  items: 200,
  payments: 100,
  extraCharges: 20,
  /** 1,000,000,000.00 — per unit price, per line amount, per payment, per charge. */
  amountMinor: 100_000_000_000,
  /** 1,000,000 units. */
  quantityMilli: 1_000_000_000,
  /** 100%. */
  rateMilliPercent: 100_000,
  /** 100 MVR per USD. */
  mvrPerUsdE4: 1_000_000,
  textLength: 10_000,
} as const

/** True for a whole number from 0 to `max`: how every bounded value in LIMITS is checked. */
export function withinLimit(value: number, max: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= max
}
