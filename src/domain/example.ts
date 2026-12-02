import { addDays, todayIso } from './dates'
import { createBlankInvoice, createLineItem } from './defaults'
import { newId } from './ids'
import type { Invoice, LineItem } from './invoice'

/**
 * "Load example" (PLAN.md §4.10): a finished sample tax invoice, so a first-time visitor
 * sees what the app makes. Every name, number and address in it is made up; the email
 * uses example.com, which is reserved for examples.
 */

function item(
  description: string,
  details: string,
  quantity: number,
  priceMinor: number,
): LineItem {
  return {
    ...createLineItem(),
    description,
    details,
    quantityMilli: quantity * 1000,
    unitPriceMinor: priceMinor,
  }
}

export interface ExampleOptions {
  now?: Date
  /** Kept from the invoice it replaces, so numbering carries on. */
  number: string
}

export function createExampleInvoice({ now = new Date(), number }: ExampleOptions): Invoice {
  const blank = createBlankInvoice({ now, number })
  const issueDate = todayIso(now)
  return {
    ...blank,
    paymentTerms: 'net15',
    dueDate: addDays(issueDate, 15),
    reference: 'PO-2041',
    from: {
      name: 'Coral Lane Design Studio',
      address: 'Example House, 2nd floor\nMalé',
      tin: '1234567GST501',
      email: 'hello@example.com',
      phone: '+960 000 0000',
      logoAssetId: null,
    },
    to: {
      name: 'Sample Island Guesthouse',
      address: 'Sample Building\nHulhumalé',
      tin: '7654321GST501',
      email: 'accounts@example.com',
      phone: '',
      logoAssetId: null,
    },
    items: [
      item('Brand identity', 'Logo, colours and type, with a short guide', 1, 1_200_000),
      item('Website design and build', 'Five pages, built for phones first', 1, 2_500_000),
      item('Photography', 'Half a day at the guesthouse, 40 edited photos', 1, 450_000),
      item('Printed menu cards', '', 60, 3_500),
    ],
    payments: [
      {
        id: newId(),
        date: issueDate,
        amountMinor: 2_000_000,
        note: 'Deposit, bank transfer',
        settling: false,
      },
    ],
    notes: 'Thank you for your business.',
    paymentDetails:
      'Sample Bank\nAccount name: Coral Lane Design Studio\nAccount number: 0000 0000 0000',
    terms: 'Payment within 15 days of the invoice date.',
  }
}
