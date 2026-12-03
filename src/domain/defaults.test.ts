import { describe, expect, it } from 'vitest'
import {
  createBlankInvoice,
  createDuplicateInvoice,
  createLineItem,
  createNextInvoice,
} from './defaults'
import { SCHEMA_VERSION } from './invoice'
import { parseInvoice } from './schema'
import { FIXED_NOW, FIXED_TODAY, fullInvoice, invoiceWith } from './test-fixtures'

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

describe('createNextInvoice', () => {
  const LATER = new Date(2027, 0, 15, 9, 30)
  const LATER_DAY = '2027-01-15'

  function previous() {
    return {
      ...fullInvoice(),
      title: 'PRO FORMA',
      currency: 'USD' as const,
      mvrPerUsdE4: 154_200,
      gst: { preset: 'tourism' as const, rateMilliPercent: 17_000 },
      to: { ...fullInvoice().to, logoAssetId: 'client-logo' },
      appearance: { template: 'minimal' as const, accent: '#0e7490', pageSize: 'letter' as const },
    }
  }

  describe('keeping my business details', () => {
    it('keeps the seller, signature, settings, payment details and terms', () => {
      const old = previous()
      const next = createNextInvoice(old, { keepDetails: true, keepClient: false, now: LATER })
      expect(next.from).toEqual(old.from)
      expect(next.signature).toEqual(old.signature)
      expect(next.currency).toBe('USD')
      expect(next.gst).toEqual(old.gst)
      expect(next.serviceCharge).toEqual(old.serviceCharge)
      expect(next.paymentDetails).toBe(old.paymentDetails)
      expect(next.terms).toBe(old.terms)
      expect(next.appearance).toEqual(old.appearance)
    })

    it('always clears the client, lines, payments, notes, reference and charges', () => {
      const next = createNextInvoice(previous(), {
        keepDetails: true,
        keepClient: false,
        now: LATER,
      })
      expect(next.to).toEqual(createBlankInvoice().to)
      expect(next.items).toHaveLength(1)
      expect(next.items[0]).toMatchObject({ description: '', unitPriceMinor: 0 })
      expect(next.payments).toEqual([])
      expect(next.notes).toBe('')
      expect(next.reference).toBe('')
      expect(next.extraCharges).toEqual([])
      expect(next.discount).toBeNull()
      expect(next.mvrPerUsdE4).toBeNull()
    })

    it('gives the title that goes with the kept GST setting', () => {
      expect(createNextInvoice(previous(), { keepDetails: true, keepClient: false }).title).toBe(
        'TAX INVOICE',
      )
      const noGst = { ...previous(), gst: null }
      const next = createNextInvoice(noGst, { keepDetails: true, keepClient: false })
      expect(next.gst).toBeNull()
      expect(next.title).toBe('INVOICE')
    })

    it('keeps service charge off when it was off', () => {
      const old = { ...previous(), serviceCharge: null, signature: null }
      const next = createNextInvoice(old, { keepDetails: true, keepClient: false })
      expect(next.serviceCharge).toBeNull()
      expect(next.signature).toBeNull()
    })

    it('shares no objects with the previous invoice', () => {
      const old = previous()
      const next = createNextInvoice(old, { keepDetails: true, keepClient: false })
      expect(next.from).not.toBe(old.from)
      expect(next.gst).not.toBe(old.gst)
      expect(next.serviceCharge).not.toBe(old.serviceCharge)
      expect(next.signature).not.toBe(old.signature)
      expect(next.appearance).not.toBe(old.appearance)
    })
  })

  describe('without keeping details', () => {
    it('is a blank invoice apart from the number', () => {
      const next = createNextInvoice(previous(), {
        keepDetails: false,
        keepClient: false,
        now: LATER,
      })
      const blank = createBlankInvoice({ now: LATER, number: 'INV-0008' })
      const { id, items, ...rest } = next
      const { id: blankId, items: blankItems, ...blankRest } = blank
      expect(rest).toEqual(blankRest)
      expect(id).not.toBe(blankId)
      const withoutIds = (lines: typeof items) => lines.map((item) => ({ ...item, id: '' }))
      expect(withoutIds(items)).toEqual(withoutIds(blankItems))
    })
  })

  describe('keeping client details', () => {
    it('keeps the client, never a client logo, and clears the rest of the invoice', () => {
      const old = previous()
      const next = createNextInvoice(old, { keepDetails: true, keepClient: true, now: LATER })
      // Only the seller has a logo; an old record's client logo is not carried over.
      expect(next.to).toEqual({ ...old.to, logoAssetId: null })
      expect(next.to).not.toBe(old.to)
      expect(next.from).toEqual(old.from)
      expect(next.items[0]).toMatchObject({ description: '', unitPriceMinor: 0 })
      expect(next.payments).toEqual([])
      expect(next.notes).toBe('')
      expect(next.reference).toBe('')
      expect(next.paymentTerms).toBe('receipt')
    })

    it('can keep the client without my business details', () => {
      const old = previous()
      const next = createNextInvoice(old, { keepDetails: false, keepClient: true, now: LATER })
      expect(next.to).toEqual({ ...old.to, logoAssetId: null })
      expect(next.from).toEqual(createBlankInvoice().from)
      expect(next.currency).toBe('MVR')
      expect(next.appearance).toEqual(createBlankInvoice().appearance)
    })
  })

  describe.each([
    { keepDetails: true, keepClient: false },
    { keepDetails: false, keepClient: false },
    { keepDetails: true, keepClient: true },
    { keepDetails: false, keepClient: true },
  ])('whatever is kept (%o)', (choice) => {
    it('advances the number', () => {
      expect(createNextInvoice(previous(), choice).number).toBe('INV-0008')
      const odd = invoiceWith({ number: 'Q-2026/A' })
      expect(createNextInvoice(odd, choice).number).toBe('Q-2026/A-2')
    })

    it('is a new record, dated today, with its due date from the default terms', () => {
      const old = previous()
      const next = createNextInvoice(old, { ...choice, now: LATER })
      expect(next.id).not.toBe(old.id)
      expect(next.issueDate).toBe(LATER_DAY)
      expect(next.paymentTerms).toBe('receipt')
      expect(next.dueDate).toBe(LATER_DAY)
      expect(next.createdAt).toBe(LATER.toISOString())
      expect(next.items[0]?.id).not.toBe(old.items[0]?.id)
    })

    it('passes validation', () => {
      expect(parseInvoice(createNextInvoice(previous(), choice)).ok).toBe(true)
    })
  })
})

describe('createDuplicateInvoice', () => {
  it('copies everything but the payments, as a new invoice dated today', () => {
    const source = fullInvoice()
    const copy = createDuplicateInvoice(source, { number: 'INV-0012', now: FIXED_NOW })
    expect(copy.id).not.toBe(source.id)
    expect(copy.number).toBe('INV-0012')
    expect(copy.issueDate).toBe(FIXED_TODAY)
    // Net 15 from today.
    expect(copy.dueDate).toBe('2026-12-17')
    expect(copy.payments).toEqual([])
    expect(copy.to).toEqual(source.to)
    expect(copy.from).toEqual(source.from)
    expect(copy.signature).toEqual(source.signature)
    expect(copy.notes).toBe(source.notes)
    const withoutId = (item: { description: string; quantityMilli: number }) => [
      item.description,
      item.quantityMilli,
    ]
    expect(copy.items.map(withoutId)).toEqual(source.items.map(withoutId))
    expect(copy.items.every((item, index) => item.id !== source.items[index]?.id)).toBe(true)
    expect(copy.createdAt).toBe(FIXED_NOW.toISOString())
    expect(parseInvoice(copy).ok).toBe(true)
  })

  it('keeps a custom due date, and shares nothing with the original', () => {
    const source = invoiceWith({ paymentTerms: 'custom', dueDate: '2027-01-31' })
    const copy = createDuplicateInvoice(source, { number: 'INV-0002', now: FIXED_NOW })
    expect(copy.dueDate).toBe('2027-01-31')
    const [first] = copy.items
    if (first) first.description = 'Changed'
    expect(source.items[0]?.description).toBe('')
  })
})
