import { describe, expect, it } from 'vitest'
import { gstChecklist } from './checklist'
import { fullInvoice, invoiceWith, line } from './test-fixtures'

const done = (invoice: Parameters<typeof gstChecklist>[0]) =>
  Object.fromEntries(gstChecklist(invoice).map((item) => [item.field, item.done]))

describe('gstChecklist', () => {
  it('lists the usual tax-invoice details, in order', () => {
    expect(gstChecklist(invoiceWith()).map((item) => item.field)).toEqual([
      'from.name',
      'from.address',
      'from.tin',
      'to.name',
      'to.address',
      'number',
      'issueDate',
      'items',
    ])
  })

  it('shows what a blank invoice is missing', () => {
    expect(done(invoiceWith())).toEqual({
      'from.name': false,
      'from.address': false,
      'from.tin': false,
      'to.name': false,
      'to.address': false,
      number: true,
      issueDate: true,
      items: false,
    })
  })

  it('ticks everything on a complete tax invoice', () => {
    expect(gstChecklist(fullInvoice()).every((item) => item.done)).toBe(true)
  })

  it('does not count blank text as filled in', () => {
    const invoice = invoiceWith({
      number: '   ',
      items: [{ ...line(1_000, 100), description: ' \n ' }],
    })
    expect(done(invoice)).toMatchObject({ number: false, items: false })
  })

  it('needs only one described line', () => {
    const invoice = invoiceWith({
      items: [{ ...line(1_000, 100), description: '' }, line(1_000, 100)],
    })
    expect(done(invoice).items).toBe(true)
  })

  it('is empty when GST is off', () => {
    expect(gstChecklist(invoiceWith({ gst: null }))).toEqual([])
  })
})
