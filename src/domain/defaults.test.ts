import { describe, expect, it } from 'vitest'
import { createBlankInvoice, createLineItem } from './defaults'
import { SCHEMA_VERSION } from './invoice'
import { parseInvoice } from './schema'
import { FIXED_NOW, FIXED_TODAY } from './test-fixtures'

describe('createBlankInvoice', () => {
  it('matches the first visit in PLAN.md §8: MVR, GST 8%, today, INV-0001', () => {
    const invoice = createBlankInvoice({ now: FIXED_NOW })
    expect(invoice).toMatchObject({
      schemaVersion: SCHEMA_VERSION,
      title: 'TAX INVOICE',
      number: 'INV-0001',
      issueDate: FIXED_TODAY,
      paymentTerms: 'receipt',
      dueDate: FIXED_TODAY,
      currency: 'MVR',
      mvrPerUsdE4: null,
      gst: { preset: 'general', rateMilliPercent: 8_000 },
      discount: null,
      serviceCharge: null,
      extraCharges: [],
      payments: [],
      signature: null,
      appearance: { template: 'classic', pageSize: 'a4' },
      createdAt: FIXED_NOW.toISOString(),
      updatedAt: FIXED_NOW.toISOString(),
    })
    expect(invoice.items).toHaveLength(1)
    expect(invoice.from.tin).toBe('')
    expect(invoice.to.logoAssetId).toBeNull()
  })

  it('passes validation', () => {
    expect(parseInvoice(createBlankInvoice()).ok).toBe(true)
  })

  it('takes the next number when given one', () => {
    expect(createBlankInvoice({ number: 'INV-0042' }).number).toBe('INV-0042')
  })

  it('never shares objects between invoices', () => {
    const a = createBlankInvoice()
    const b = createBlankInvoice()
    expect(a.id).not.toBe(b.id)
    expect(a.gst).not.toBe(b.gst)
    expect(a.appearance).not.toBe(b.appearance)
    expect(a.from).not.toBe(b.from)
  })
})

describe('createLineItem', () => {
  it('starts at quantity 1, no price, standard GST', () => {
    expect(createLineItem()).toMatchObject({
      description: '',
      details: '',
      quantityMilli: 1_000,
      unitPriceMinor: 0,
      gstTreatment: 'standard',
    })
  })
})
