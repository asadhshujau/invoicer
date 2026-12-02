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
})
