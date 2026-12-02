import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fullInvoice } from '@/domain/test-fixtures'
import {
  makeStorageUnavailable,
  putRawInvoice,
  simulateReload,
  useFreshDatabase,
} from '@/storage/test-utils'
import { useInvoiceStore } from '@/stores/invoice'
import { AUTOSAVE_DELAY_MS } from '@/composables/useAutosave'
import App from './App.vue'

const mounted: ReturnType<typeof mount>[] = []

/** Opens the app as a fresh page would. */
async function openApp() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(App, { global: { plugins: [pinia] } })
  mounted.push(wrapper)
  const store = useInvoiceStore()
  await vi.waitFor(() => expect(store.ready).toBe(true))
  await flushPromises()
  return { wrapper, store }
}

beforeEach(async () => {
  await useFreshDatabase()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.restoreAllMocks()
})

describe('App', () => {
  it('shows the app name as the page heading', async () => {
    const { wrapper } = await openApp()
    expect(wrapper.get('h1').text()).toBe('Invoicer')
  })

  it('shows a skeleton, not the sheet, until the stored invoice has loaded', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(App, { global: { plugins: [pinia] } })
    mounted.push(wrapper)
    expect(wrapper.find('[data-testid="sheet"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="sheet-skeleton"]').attributes('aria-busy')).toBe('true')

    await vi.waitFor(() => expect(useInvoiceStore().ready).toBe(true))
    await flushPromises()
    expect(wrapper.find('[data-testid="sheet"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="sheet-skeleton"]').exists()).toBe(false)
  })

  it('restores the last invoice on load', async () => {
    const stored = fullInvoice()
    await putRawInvoice(structuredClone(stored))
    const { store } = await openApp()
    expect(store.invoice).toEqual(stored)
  })

  it('autosaves an edit and restores it after a reload', async () => {
    const first = await openApp()
    first.store.updateParty('from', { name: 'Reef Studio' })
    await vi.waitFor(() => expect(first.store.saveState).toBe('saved'), {
      timeout: AUTOSAVE_DELAY_MS * 5,
    })
    first.wrapper.unmount()

    await simulateReload()
    const second = await openApp()
    expect(second.store.invoice.from.name).toBe('Reef Studio')
    expect(second.store.invoice.id).toBe(first.store.invoice.id)
  })

  it('says plainly when changes cannot be saved, and still shows the sheet', async () => {
    await makeStorageUnavailable()
    const { wrapper } = await openApp()
    expect(wrapper.get('[role="status"]').text()).toContain('changes will be lost')
    expect(wrapper.find('[data-testid="sheet"]').exists()).toBe(true)
  })

  it('shows no notice when all is well', async () => {
    const { wrapper } = await openApp()
    expect(wrapper.get('[role="status"]').text()).toBe('')
  })

  it('sends edits on the sheet to the store', async () => {
    const { wrapper, store } = await openApp()
    await wrapper.get('input[aria-label="Client name"]').setValue('Acme Pvt Ltd')
    await wrapper.get('textarea[aria-label="Your address"]').setValue('Malé\nMaldives')
    await wrapper.get('input[aria-label="Quantity, line 1"]').setValue('2')
    await wrapper.get('input[aria-label="Unit price, line 1"]').setValue('1,500')
    expect(store.invoice.to.name).toBe('Acme Pvt Ltd')
    expect(store.invoice.from.address).toBe('Malé\nMaldives')
    expect(store.invoice.items[0]).toMatchObject({ quantityMilli: 2000, unitPriceMinor: 150_000 })
    expect(wrapper.get('[data-row="total"] dd').text()).toBe('3,240.00')
  })

  it('moves the due date when payment terms are picked, and Custom when it is edited', async () => {
    const { wrapper, store } = await openApp()
    await wrapper.get('input[aria-label="Invoice date"]').setValue('2026-12-10')
    await wrapper.get('select[aria-label="Payment terms"]').setValue('net30')
    expect(store.invoice.dueDate).toBe('2027-01-09')
    expect(wrapper.text()).toContain('9 Jan 2027')

    await wrapper.get('input[aria-label="Due date"]').setValue('2027-01-31')
    expect(store.invoice.paymentTerms).toBe('custom')
    expect(wrapper.get<HTMLSelectElement>('select[aria-label="Payment terms"]').element.value).toBe(
      'custom',
    )
  })

  it('refuses a line too large to store, and says why', async () => {
    const { wrapper, store } = await openApp()
    await wrapper.get('input[aria-label="Unit price, line 1"]').setValue('1,000,000,000')
    await wrapper.get('input[aria-label="Quantity, line 1"]').setValue('2')
    expect(store.invoice.items[0]?.quantityMilli).toBe(1000)
    expect(wrapper.text()).toContain('This line would come to more than 1,000,000,000.00')
    expect(wrapper.get('input[aria-label="Quantity, line 1"]').attributes('aria-invalid')).toBe(
      'true',
    )
  })

  it('adds a line from the Add line button', async () => {
    const { wrapper, store } = await openApp()
    const addLine = wrapper.findAll('button').find((button) => button.text() === 'Add line')
    await (addLine ?? expect.fail('no Add line button')).trigger('click')
    expect(store.invoice.items).toHaveLength(2)
    expect(wrapper.find('input[aria-label="Description, line 2"]').exists()).toBe(true)
  })

  it('hides the GST rows and line treatments with No GST', async () => {
    const { wrapper, store } = await openApp()
    expect(wrapper.find('select[aria-label="GST, line 1"]').exists()).toBe(true)
    store.setGst(null)
    await flushPromises()
    expect(wrapper.find('select[aria-label="GST, line 1"]').exists()).toBe(false)
    expect(wrapper.find('[data-row="gst"]').exists()).toBe(false)
    expect(wrapper.get<HTMLInputElement>('input[aria-label="Document title"]').element.value).toBe(
      'INVOICE',
    )
  })
})
