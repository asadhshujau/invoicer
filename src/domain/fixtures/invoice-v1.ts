/**
 * A version-1 invoice record exactly as browsers store it. Never edit this file: it
 * stands for data already saved on people's devices. When the schema moves on, the
 * migration tests read this fixture and check what it becomes.
 */
export const INVOICE_V1: unknown = Object.freeze({
  id: '6f1c2d3e-4a5b-4c6d-8e7f-8091a2b3c4d5',
  schemaVersion: 1,
  title: 'TAX INVOICE',
  number: 'INV-0007',
  issueDate: '2026-12-02',
  paymentTerms: 'net15',
  dueDate: '2026-12-17',
  reference: 'PO-118',
  from: {
    name: 'Reef Studio Pvt Ltd',
    address: 'M. Example House\nMalé',
    tin: '1000001GST501',
    email: 'hello@example.com',
    phone: '+960 300 0000',
    logoAssetId: '0b9a8c7d-6e5f-4a3b-9c2d-1e0f9a8b7c6d',
  },
  to: {
    name: 'Acme Pvt Ltd',
    address: 'H. Sample Building\nMalé',
    tin: '1000002GST501',
    email: 'accounts@example.com',
    phone: '+960 300 0001',
    logoAssetId: null,
  },
  items: [
    {
      id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
      description: 'Website design',
      details: 'Five pages',
      quantityMilli: 2000,
      unitPriceMinor: 150_000,
      gstTreatment: 'standard',
    },
    {
      id: '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e',
      description: 'Export packaging',
      details: '',
      quantityMilli: 1000,
      unitPriceMinor: 30_000,
      gstTreatment: 'zeroRated',
    },
    {
      id: '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f',
      description: 'Training session',
      details: '',
      quantityMilli: 1500,
      unitPriceMinor: 20_000,
      gstTreatment: 'exempt',
    },
  ],
  currency: 'USD',
  mvrPerUsdE4: 154_200,
  discount: { kind: 'percent', value: 5_000 },
  serviceCharge: { rateMilliPercent: 10_000, gstApplies: true },
  gst: { preset: 'general', rateMilliPercent: 8_000 },
  extraCharges: [
    { id: '4d5e6f7a-8b9c-4d0e-9f1a-2b3c4d5e6f7a', label: 'Green tax', amountMinor: 600 },
  ],
  payments: [
    {
      id: '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b',
      date: '2026-12-05',
      amountMinor: 100_000,
      note: 'Bank transfer',
      settling: false,
    },
  ],
  notes: 'Thank you.',
  paymentDetails: 'BML 7730000000000',
  terms: 'Payment within 15 days.',
  signature: { assetId: '6f7a8b9c-0d1e-4f2a-9b3c-4d5e6f7a8b9c', signerName: 'A. Manager' },
  appearance: { template: 'classic', accent: '#3046b3', pageSize: 'a4' },
  createdAt: '2026-12-02T05:00:00.000Z',
  updatedAt: '2026-12-02T05:30:00.000Z',
})
