import type { Invoice } from './invoice'

/**
 * The name of an exported invoice (PLAN.md §4.7): "Tax Invoice INV-0007 - Acme Pvt Ltd".
 * The print view uses it as the document title, which browsers offer as the file name.
 */

const MAX_LENGTH = 120

/** "TAX INVOICE" reads better as "Tax Invoice" in a file name; a mixed-case title is kept. */
function titleWords(title: string): string {
  if (title !== title.toUpperCase()) return title
  return title.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, gap: string, letter: string) => {
    return gap + letter.toUpperCase()
  })
}

/** Removes what file systems refuse (Windows is the strictest) and tidies the spaces. */
function clean(text: string): string {
  return (
    text
      .replace(/[/\\]/g, '-')
      // eslint-disable-next-line no-control-regex -- control characters are what is being removed
      .replace(/[<>:"|?*\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  )
}

export function exportTitle(invoice: Pick<Invoice, 'title' | 'number' | 'to'>): string {
  const title = clean(titleWords(invoice.title.trim())) || 'Invoice'
  const number = clean(invoice.number)
  const client = clean(invoice.to.name)
  const name = [number ? `${title} ${number}` : title, client].filter(Boolean).join(' - ')
  // Trailing dots and spaces are dropped by Windows, so they are not left at a cut.
  return name.slice(0, MAX_LENGTH).replace(/[\s.]+$/, '')
}

export function exportFileName(invoice: Pick<Invoice, 'title' | 'number' | 'to'>): string {
  return `${exportTitle(invoice)}.pdf`
}

/** "Invoicer backup INV-0007 2026-12-03.json": the invoice's number and the day it was saved. */
export function backupFileName(invoice: Pick<Invoice, 'number'>, today: string): string {
  const number = clean(invoice.number)
  return `${['Invoicer backup', number, today].filter(Boolean).join(' ')}.json`
}
