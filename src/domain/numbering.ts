/** Invoice numbers (PLAN.md §4.8, §4.10): the trailing number advances on New. */

export const FIRST_INVOICE_NUMBER = 'INV-0001'

/**
 * The next invoice number. The trailing digits go up by one and keep their width
 * ("INV-0007" → "INV-0008", "INV-0999" → "INV-1000", "INV-9999" → "INV-10000").
 * A number that does not end in digits gets "-2" ("2026/07-A" → "2026/07-A-2"), so it
 * is never reused. An empty number starts the sequence.
 */
export function nextInvoiceNumber(current: string): string {
  const trimmed = current.trim()
  if (trimmed === '') return FIRST_INVOICE_NUMBER

  const match = /^(.*?)(\d+)$/.exec(trimmed)
  if (!match) return `${trimmed}-2`

  const prefix = match[1] ?? ''
  const digits = match[2] ?? ''
  const next = (BigInt(digits) + 1n).toString()
  return prefix + next.padStart(digits.length, '0')
}
