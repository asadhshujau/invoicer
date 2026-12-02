import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIMITS } from '@/domain/invoice'
import { simulateReload, useFreshDatabase } from '@/storage/test-utils'
import { useInvoiceStore } from './invoice'

// The invoice's settings (PLAN.md §4.5, §4.10): MVR equivalent, service charge, discount,
// charges without GST, template and accent. Each change is kept, and anything out of
// range is refused without touching the invoice.

async function openApp() {
  setActivePinia(createPinia())
  const store = useInvoiceStore()
  await store.load()
  return store
}

async function saveAndReload(store: ReturnType<typeof useInvoiceStore>) {
  await store.save()
  await simulateReload()
  return openApp()
}

beforeEach(async () => {
  await useFreshDatabase()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('MVR equivalent', () => {
  it('stores the rate, switches off with null, and survives a reload', async () => {
    let store = await openApp()
    store.setCurrency('USD')
    expect(store.setExchangeRate(154_200)).toBe(true)
    expect(store.totals.reportingEquivalent).not.toBeNull()

    store = await saveAndReload(store)
    expect(store.invoice.mvrPerUsdE4).toBe(154_200)

    store.setExchangeRate(null)
    expect(store.totals.reportingEquivalent).toBeNull()
  })

  it('refuses a rate of zero or beyond the limit', async () => {
    const store = await openApp()
    const revision = store.revision
    expect(store.setExchangeRate(0)).toBe(false)
    expect(store.setExchangeRate(LIMITS.mvrPerUsdE4 + 1)).toBe(false)
    expect(store.setExchangeRate(1.5)).toBe(false)
    expect(store.invoice.mvrPerUsdE4).toBeNull()
    expect(store.revision).toBe(revision)
  })
})

describe('service charge', () => {
  it('is off by default, and starts at 10% with GST on it when switched on', async () => {
    const store = await openApp()
    expect(store.invoice.serviceCharge).toBeNull()
    store.setServiceChargeOn(true)
    expect(store.invoice.serviceCharge).toEqual({ rateMilliPercent: 10_000, gstApplies: true })
  })

  it('changes rate and the GST switch, and both feed the totals', async () => {
    const store = await openApp()
    const line = store.invoice.items[0]?.id ?? ''
    store.updateLine(line, { unitPriceMinor: 100_000 })
    store.setServiceChargeOn(true)
    expect(store.totals.gstMinor).toBe(8_800)

    expect(store.updateServiceCharge({ gstApplies: false })).toBe(true)
    expect(store.totals.gstMinor).toBe(8_000)
    expect(store.updateServiceCharge({ rateMilliPercent: 12_500 })).toBe(true)
    expect(store.totals.serviceChargeMinor).toBe(12_500)
  })

  it('refuses a rate over 100%, and changes nothing while off', async () => {
    const store = await openApp()
    expect(store.updateServiceCharge({ gstApplies: false })).toBe(false)
    store.setServiceChargeOn(true)
    expect(store.updateServiceCharge({ rateMilliPercent: LIMITS.rateMilliPercent + 1 })).toBe(false)
    expect(store.invoice.serviceCharge?.rateMilliPercent).toBe(10_000)
    store.setServiceChargeOn(false)
    expect(store.invoice.serviceCharge).toBeNull()
  })
})

describe('discount', () => {
  it('takes a percentage or a fixed amount, starting from zero with each kind', async () => {
    let store = await openApp()
    const line = store.invoice.items[0]?.id ?? ''
    store.updateLine(line, { unitPriceMinor: 100_000 })

    store.setDiscountKind('percent')
    expect(store.setDiscountValue(10_000)).toBe(true)
    expect(store.totals.discountMinor).toBe(10_000)

    store.setDiscountKind('fixed')
    expect(store.invoice.discount).toEqual({ kind: 'fixed', value: 0 })
    expect(store.setDiscountValue(2_500)).toBe(true)
    expect(store.totals.discountMinor).toBe(2_500)

    store = await saveAndReload(store)
    expect(store.invoice.discount).toEqual({ kind: 'fixed', value: 2_500 })

    store.setDiscountKind(null)
    expect(store.invoice.discount).toBeNull()
  })

  it('refuses a percentage over 100% and an amount over the limit', async () => {
    const store = await openApp()
    expect(store.setDiscountValue(1)).toBe(false)
    store.setDiscountKind('percent')
    expect(store.setDiscountValue(LIMITS.rateMilliPercent + 1)).toBe(false)
    store.setDiscountKind('fixed')
    expect(store.setDiscountValue(LIMITS.rateMilliPercent + 1)).toBe(true)
    expect(store.setDiscountValue(LIMITS.amountMinor + 1)).toBe(false)
  })
})

describe('charges without GST', () => {
  it('adds, changes and removes a charge, which counts after GST', async () => {
    let store = await openApp()
    const line = store.invoice.items[0]?.id ?? ''
    store.updateLine(line, { unitPriceMinor: 100_000 })
    const id = store.addExtraCharge() ?? ''
    expect(store.updateExtraCharge(id, { label: 'Green tax', amountMinor: 600 })).toBe(true)
    expect(store.totals.gstMinor).toBe(8_000)
    expect(store.totals.totalMinor).toBe(108_600)

    store = await saveAndReload(store)
    expect(store.invoice.extraCharges).toEqual([{ id, label: 'Green tax', amountMinor: 600 }])

    const removed = store.removeExtraCharge(id)
    expect(store.invoice.extraCharges).toEqual([])
    if (removed) store.restoreExtraCharge(removed)
    expect(store.invoice.extraCharges).toEqual([{ id, label: 'Green tax', amountMinor: 600 }])
    // A second undo does not add it twice.
    if (removed) store.restoreExtraCharge(removed)
    expect(store.invoice.extraCharges).toHaveLength(1)
  })

  it('puts a removed charge back where it was', async () => {
    const store = await openApp()
    const ids = [store.addExtraCharge(), store.addExtraCharge(), store.addExtraCharge()]
    const removed = store.removeExtraCharge(ids[1] ?? '')
    if (removed) store.restoreExtraCharge(removed)
    expect(store.invoice.extraCharges.map((charge) => charge.id)).toEqual(ids)
  })

  it('stops at the limit and refuses an amount beyond it', async () => {
    const store = await openApp()
    for (let i = 0; i < LIMITS.extraCharges; i++) store.addExtraCharge()
    expect(store.canAddExtraCharge).toBe(false)
    expect(store.addExtraCharge()).toBeNull()
    const id = store.invoice.extraCharges[0]?.id ?? ''
    expect(store.updateExtraCharge(id, { amountMinor: LIMITS.amountMinor + 1 })).toBe(false)
    expect(store.updateExtraCharge('missing', { label: 'x' })).toBe(false)
  })
})

describe('appearance', () => {
  it('keeps the template and accent colour, lower-cased', async () => {
    let store = await openApp()
    store.setTemplate('modern')
    expect(store.setAccent('#0F6E66')).toBe(true)
    store = await saveAndReload(store)
    expect(store.invoice.appearance).toMatchObject({ template: 'modern', accent: '#0f6e66' })
  })

  it('refuses a colour that is not #rrggbb', async () => {
    const store = await openApp()
    expect(store.setAccent('teal')).toBe(false)
    expect(store.setAccent('#abc')).toBe(false)
    expect(store.invoice.appearance.accent).toBe('#3046b3')
  })
})
