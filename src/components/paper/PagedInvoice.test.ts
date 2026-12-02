import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { createLineItem } from '@/domain/defaults'
import { fullInvoice, line, payment } from '@/domain/test-fixtures'
import { providePagination } from '@/composables/usePagination'
import { useInvoiceStore } from '@/stores/invoice'
import type { Invoice } from '@/domain/invoice'
import InvoicePaper from './InvoicePaper.vue'
import PagedInvoice from './PagedInvoice.vue'

// The paged view (PLAN.md §5.5) feeds Preview, the PDF file and print: it must show the
// invoice as plain text, with no controls, placeholders or empty optional fields.

const mounted: ReturnType<typeof mount>[] = []

/** A store holding the invoice, set directly: these tests are about drawing, not storage. */
function storeWith(invoice: Invoice) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useInvoiceStore().$patch((state) => {
    state.invoice = invoice
  })
  return pinia
}

async function render(invoice: Invoice) {
  const pinia = storeWith(invoice)
  const Host = defineComponent({
    setup() {
      providePagination()
      return () => h(PagedInvoice)
    },
  })
  const wrapper = mount(Host, { global: { plugins: [pinia] } })
  mounted.push(wrapper)
  await flushPromises()
  return wrapper
}

function invoiceWith(overrides: Partial<Invoice>): Invoice {
  // No logo: there is no image behind the fixture's logo id.
  const base = fullInvoice()
  return { ...base, from: { ...base.from, logoAssetId: null }, ...overrides }
}

afterEach(() => mounted.splice(0).forEach((wrapper) => wrapper.unmount()))

describe('the paged view', () => {
  it('shows the invoice as text, with no controls', async () => {
    const wrapper = await render(invoiceWith({}))
    expect(wrapper.findAll('input, textarea, select, button')).toHaveLength(0)
    const text = wrapper.text()
    expect(text).toContain('Reef Studio Pvt Ltd')
    expect(text).toContain('INV-0007')
    expect(text).toContain('1000002GST501')
    expect(text).toContain('Total')
  })

  it('shows no placeholders or control labels', async () => {
    const base = invoiceWith({})
    const wrapper = await render({
      ...base,
      to: { ...base.to, tin: '', email: '', phone: '' },
      reference: '',
      dueDate: null,
      paymentTerms: 'custom',
      notes: '',
      paymentDetails: '',
      terms: '',
    })
    const text = wrapper.text()
    for (const hidden of [
      'Add logo',
      'Add TIN',
      'Add line',
      'Details (optional)',
      'Reference',
      'Due',
      'Notes',
      'Payment details',
      'Terms and conditions',
      'Standard',
    ]) {
      expect(text).not.toContain(hidden)
    }
    // The seller's TIN is filled in and stays; the buyer's is empty and goes, label and all.
    expect(text.match(/TIN/g)).toHaveLength(1)
  })

  it('leaves out a party with nothing filled in', async () => {
    const base = invoiceWith({})
    const wrapper = await render({
      ...base,
      to: { ...base.to, name: '', address: '', tin: '', email: '', phone: '' },
    })
    expect(wrapper.text()).not.toContain('Bill to')
    expect(wrapper.text()).toContain('From')
  })

  it('leaves out lines nobody has typed into, and keeps the rest', async () => {
    const typed = { ...line(2000, 15_000), description: 'Website design' }
    const wrapper = await render(
      invoiceWith({ items: [createLineItem(), typed, createLineItem()] }),
    )
    expect(wrapper.findAll('[data-line-id]')).toHaveLength(1)
    expect(wrapper.get('[data-line-id]').text()).toContain('Website design')
  })

  it('tags only the lines that are not standard-rated', async () => {
    const items = [
      { ...line(1000, 100), description: 'Design' },
      { ...line(1000, 100, 'zeroRated'), description: 'Export' },
      { ...line(1000, 100, 'exempt'), description: 'Medical' },
    ]
    const wrapper = await render(invoiceWith({ items }))
    const rows = wrapper.findAll('[data-line-id]').map((row) => row.text())
    expect(rows[0]).not.toMatch(/Zero-rated|Exempt|Standard/)
    expect(rows[1]).toContain('Zero-rated')
    expect(rows[2]).toContain('Exempt')
  })

  it('repeats nothing it was not given: one page, with every part once', async () => {
    const wrapper = await render(invoiceWith({}))
    expect(wrapper.findAll('[data-page]')).toHaveLength(1)
    expect(wrapper.findAll('[data-block="header"]')).toHaveLength(1)
    expect(wrapper.findAll('[data-block="totals"]')).toHaveLength(1)
  })
})

describe('payments on the page', () => {
  const owing = () =>
    invoiceWith({
      items: [line(1000, 100_000)],
      discount: null,
      serviceCharge: null,
      extraCharges: [],
      payments: [],
    })

  it('stamps PAID, with the date of the last payment, only once the balance is settled', async () => {
    const partly = await render({ ...owing(), payments: [payment('2026-12-03', 50_000)] })
    expect(partly.find('[data-testid="paid-stamp"]').exists()).toBe(false)
    expect(partly.get('[data-row="balance"]').text()).toContain('580.00')

    const settled = await render({
      ...owing(),
      payments: [payment('2026-12-09', 50_000), payment('2026-12-04', 58_000)],
    })
    expect(settled.get('[data-testid="paid-stamp"]').text()).toMatch(/Paid\s*on 9 Dec 2026/)
  })

  it('never stamps an invoice with nothing to pay', async () => {
    const blank = await render(
      invoiceWith({ items: [createLineItem()], extraCharges: [], payments: [] }),
    )
    expect(blank.find('[data-testid="paid-stamp"]').exists()).toBe(false)
  })

  it('lists the payments that have an amount, and leaves the block out when none has', async () => {
    const listed = await render({
      ...owing(),
      payments: [
        { ...payment('2026-12-03', 50_000), note: 'Bank transfer' },
        payment('2026-12-04', 0),
      ],
    })
    expect(listed.findAll('[data-payment-id]')).toHaveLength(1)
    expect(listed.get('[data-block="payments"]').text()).toContain('Bank transfer')
    expect(listed.get('[data-block="payments"]').findAll('button, input')).toHaveLength(0)

    const none = await render({ ...owing(), payments: [payment('2026-12-04', 0)] })
    expect(none.find('[data-block="payments"]').exists()).toBe(false)
  })
})

describe('the editing view', () => {
  it('still shows fields and controls', () => {
    const pinia = storeWith(invoiceWith({}))
    const wrapper = mount(InvoicePaper, { global: { plugins: [pinia] } })
    mounted.push(wrapper)
    expect(wrapper.findAll('input').length).toBeGreaterThan(5)
    expect(wrapper.text()).toContain('Add line')
  })
})
