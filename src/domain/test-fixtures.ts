// Builders for domain tests. Not imported by the app.
import { createBlankInvoice } from './defaults'
import { newId } from './ids'
import type { GstTreatment, Invoice, LineItem, Payment } from './invoice'

/** 2 Dec 2026, 10:00 on the local clock. */
export const FIXED_NOW = new Date(2026, 11, 2, 10, 0, 0)
export const FIXED_TODAY = '2026-12-02'

export function invoiceWith(overrides: Partial<Invoice> = {}): Invoice {
  return { ...createBlankInvoice({ now: FIXED_NOW }), ...overrides }
}

/** A line with the quantity in thousandths and the price in minor units. */
export function line(
  quantityMilli: number,
  unitPriceMinor: number,
  gstTreatment: GstTreatment = 'standard',
): LineItem {
  return {
    id: newId(),
    description: 'Item',
    details: '',
    quantityMilli,
    unitPriceMinor,
    gstTreatment,
  }
}

export function payment(date: string, amountMinor: number, settling = false): Payment {
  return { id: newId(), date, amountMinor, note: '', settling }
}

/** A tax invoice with every field filled in. */
export function fullInvoice(): Invoice {
  return invoiceWith({
    title: 'TAX INVOICE',
    number: 'INV-0007',
    paymentTerms: 'net15',
    dueDate: '2026-12-17',
    reference: 'PO-118',
    from: {
      name: 'Reef Studio Pvt Ltd',
      address: 'M. Example House\nMalé',
      tin: '1000001GST501',
      email: 'hello@example.com',
      phone: '+960 300 0000',
      logoAssetId: newId(),
    },
    to: {
      name: 'Acme Pvt Ltd',
      address: 'H. Sample Building\nMalé',
      tin: '1000002GST501',
      email: 'accounts@example.com',
      phone: '+960 300 0001',
      logoAssetId: null,
    },
    items: [line(2000, 150_000), line(1000, 30_000, 'zeroRated'), line(1500, 20_000, 'exempt')],
    discount: { kind: 'percent', value: 5_000 },
    serviceCharge: { rateMilliPercent: 10_000, gstApplies: true },
    extraCharges: [{ id: newId(), label: 'Green tax', amountMinor: 600 }],
    payments: [payment('2026-12-05', 100_000)],
    notes: 'Thank you.',
    paymentDetails: 'BML 7730000000000',
    terms: 'Payment within 15 days.',
    signature: { assetId: newId(), signerName: 'A. Manager' },
  })
}
