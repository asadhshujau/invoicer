import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIMITS } from '@/domain/invoice'
import { simulateReload, useFreshDatabase } from '@/storage/test-utils'
import { useInvoiceStore } from './invoice'

// Payments and Mark as paid / unpaid (PLAN.md §4.6). Status and the stamp are derived
// from the payments and the total, never stored.

const TODAY = '2026-12-02'

/** A loaded store whose invoice totals 1,080.00: one line of 1,000.00 plus GST 8%. */
async function storeOwing() {
  const store = useInvoiceStore()
  await store.load()
  const id = store.invoice.items[0]?.id ?? expect.fail('no line')
  store.updateLine(id, { description: 'Design', unitPriceMinor: 100_000 })
  expect(store.totals.totalMinor).toBe(108_000)
  return store
}

function addPaymentOf(store: ReturnType<typeof useInvoiceStore>, amountMinor: number): string {
  const id = store.addPayment() ?? expect.fail('no payment added')
  expect(store.updatePayment(id, { amountMinor })).toBe(true)
  return id
}

beforeEach(async () => {
  await useFreshDatabase()
  setActivePinia(createPinia())
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 2, 10) })
})

afterEach(() => vi.useRealTimers())

describe('recording payments', () => {
  it('adds a payment dated today with no amount, leaving the invoice unpaid', async () => {
    const store = await storeOwing()
    const id = store.addPayment()
    expect(store.invoice.payments).toEqual([
      { id, date: TODAY, amountMinor: 0, note: '', settling: false },
    ])
    expect(store.totals.status).toBe('unpaid')
  })

  it('takes a partial payment off the balance due', async () => {
    const store = await storeOwing()
    addPaymentOf(store, 40_000)
    expect(store.totals).toMatchObject({
      paidMinor: 40_000,
      balanceDueMinor: 68_000,
      status: 'partiallyPaid',
      paidOn: null,
    })
  })

  it('is paid once the payments cover the total, dated by the latest payment', async () => {
    const store = await storeOwing()
    const first = addPaymentOf(store, 40_000)
    const second = addPaymentOf(store, 68_000)
    store.updatePayment(first, { date: '2026-12-10' })
    store.updatePayment(second, { date: '2026-12-05' })
    expect(store.totals).toMatchObject({ balanceDueMinor: 0, status: 'paid', paidOn: '2026-12-10' })
  })

  it('is no longer paid when the invoice is changed so that money is owed again', async () => {
    const store = await storeOwing()
    addPaymentOf(store, 108_000)
    expect(store.totals.status).toBe('paid')
    const line = store.addLine() ?? expect.fail('no line')
    store.updateLine(line, { unitPriceMinor: 5_000 })
    expect(store.totals).toMatchObject({ status: 'partiallyPaid', balanceDueMinor: 5_400 })
  })

  it('refuses a date that is not one, and an amount out of range', async () => {
    const store = await storeOwing()
    const id = addPaymentOf(store, 1_000)
    const revision = store.revision
    expect(store.updatePayment(id, { date: '2026-02-30' })).toBe(false)
    expect(store.updatePayment(id, { amountMinor: -1 })).toBe(false)
    expect(store.updatePayment(id, { amountMinor: LIMITS.amountMinor + 1 })).toBe(false)
    expect(store.updatePayment(id, { amountMinor: 1.5 })).toBe(false)
    expect(store.updatePayment('missing', { note: 'x' })).toBe(false)
    expect(store.revision).toBe(revision)
    expect(store.invoice.payments[0]?.amountMinor).toBe(1_000)
  })

  it('stops at the most payments an invoice may have', async () => {
    const store = await storeOwing()
    for (let i = 0; i < LIMITS.payments; i++) store.addPayment()
    expect(store.canAddPayment).toBe(false)
    expect(store.addPayment()).toBeNull()
    expect(store.invoice.payments).toHaveLength(LIMITS.payments)
  })

  it('keeps payments across a reload', async () => {
    const store = await storeOwing()
    addPaymentOf(store, 40_000)
    await store.save()
    await simulateReload()
    setActivePinia(createPinia())
    const reloaded = useInvoiceStore()
    await reloaded.load()
    expect(reloaded.totals.balanceDueMinor).toBe(68_000)
  })
})

describe('deleting a payment', () => {
  it('can be undone, putting the payment back where it was', async () => {
    const store = await storeOwing()
    const ids = [
      addPaymentOf(store, 10_000),
      addPaymentOf(store, 20_000),
      addPaymentOf(store, 30_000),
    ]
    const removed = store.removePayment(ids[1] ?? '') ?? expect.fail('nothing removed')
    expect(store.totals.paidMinor).toBe(40_000)
    store.restorePayments([removed])
    expect(store.invoice.payments.map((p) => p.id)).toEqual(ids)
    expect(store.totals.paidMinor).toBe(60_000)
  })

  it('undoes once, however often it is asked', async () => {
    const store = await storeOwing()
    const removed =
      store.removePayment(addPaymentOf(store, 10_000)) ?? expect.fail('nothing removed')
    store.restorePayments([removed])
    store.restorePayments([removed])
    expect(store.invoice.payments).toHaveLength(1)
  })
})

describe('Mark as paid and Mark as unpaid', () => {
  it('records one payment for what is still owed, dated today, and stamps the invoice', async () => {
    const store = await storeOwing()
    addPaymentOf(store, 40_000)
    expect(store.markAsPaid()).toBe(true)
    expect(store.invoice.payments.at(-1)).toMatchObject({
      date: TODAY,
      amountMinor: 68_000,
      settling: true,
    })
    expect(store.totals).toMatchObject({ status: 'paid', paidOn: TODAY, balanceDueMinor: 0 })
  })

  it('does nothing when nothing is owed, including on a blank invoice', async () => {
    const store = useInvoiceStore()
    await store.load()
    expect(store.markAsPaid()).toBe(false)
    expect(store.totals.status).toBe('unpaid')

    const owing = await storeOwing()
    addPaymentOf(owing, 108_000)
    expect(owing.markAsPaid()).toBe(false)
    expect(owing.invoice.payments).toHaveLength(1)
  })

  it('takes back only its own payment, and the undo puts it back', async () => {
    const store = await storeOwing()
    const own = addPaymentOf(store, 40_000)
    store.markAsPaid()
    expect(store.canMarkUnpaid).toBe(true)

    const removed = store.markAsUnpaid()
    expect(store.invoice.payments.map((p) => p.id)).toEqual([own])
    expect(store.totals).toMatchObject({ status: 'partiallyPaid', balanceDueMinor: 68_000 })
    expect(store.canMarkUnpaid).toBe(false)

    store.restorePayments(removed)
    expect(store.totals.status).toBe('paid')
  })

  it('has nothing to take back when the recorded payments settled the invoice', async () => {
    const store = await storeOwing()
    addPaymentOf(store, 108_000)
    expect(store.totals.status).toBe('paid')
    expect(store.canMarkUnpaid).toBe(false)
    expect(store.markAsUnpaid()).toEqual([])
    expect(store.totals.status).toBe('paid')
  })
})
