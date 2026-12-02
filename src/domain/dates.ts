import type { PaymentTerms } from './invoice'

/**
 * Calendar dates as ISO strings (yyyy-mm-dd), never Date objects, so a date means the
 * same day in every time zone. Arithmetic runs in UTC to avoid daylight-saving and
 * offset surprises.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

function parts(iso: string): { year: number; month: number; day: number } | null {
  const match = ISO_DATE.exec(iso)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const probe = new Date(Date.UTC(year, month - 1, day))
  const valid =
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  return valid ? { year, month, day } : null
}

/** True for a real calendar date in yyyy-mm-dd form ("2026-02-30" is false). */
export function isIsoDate(value: string): boolean {
  return parts(value) !== null
}

function pad(value: number, width: number): string {
  return value.toString().padStart(width, '0')
}

/** The date on the device's own calendar, which is the day the person sees. */
export function todayIso(now: Date = new Date()): string {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1, 2)}-${pad(now.getDate(), 2)}`
}

export function addDays(iso: string, days: number): string {
  const p = parts(iso)
  if (!p) throw new RangeError(`Not an ISO date: ${iso}`)
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day + days))
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`
}

/** Negative when a is before b. ISO dates compare correctly as strings. */
export function compareIsoDates(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-12-02" → "2 Dec 2026". Anything that is not a date comes back unchanged. */
export function formatDate(iso: string): string {
  const p = parts(iso)
  if (!p) return iso
  return `${p.day} ${MONTHS[p.month - 1] ?? ''} ${p.year}`
}

export interface PaymentTermsInfo {
  label: string
  /** Days after the invoice date; null for custom, where the due date is typed in. */
  days: number | null
}

export const PAYMENT_TERMS: Record<PaymentTerms, PaymentTermsInfo> = {
  receipt: { label: 'Due on receipt', days: 0 },
  net7: { label: 'Net 7', days: 7 },
  net15: { label: 'Net 15', days: 15 },
  net30: { label: 'Net 30', days: 30 },
  custom: { label: 'Custom', days: null },
}

export const DEFAULT_PAYMENT_TERMS: PaymentTerms = 'receipt'

/**
 * The due date that a preset sets. Custom keeps whatever due date is already there, so
 * picking Custom never wipes a typed date.
 */
export function dueDateForTerms(
  issueDate: string,
  terms: PaymentTerms,
  currentDueDate: string | null,
): string | null {
  const days = PAYMENT_TERMS[terms].days
  if (days === null) return currentDueDate
  return isIsoDate(issueDate) ? addDays(issueDate, days) : currentDueDate
}

/** Overdue: past the due date with money still owed. Never printed. */
export function isOverdue(dueDate: string | null, balanceDueMinor: number, today: string): boolean {
  return dueDate !== null && balanceDueMinor > 0 && compareIsoDates(today, dueDate) > 0
}
