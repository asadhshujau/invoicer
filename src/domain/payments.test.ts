import { describe, expect, it } from 'vitest'
import {
  createPayment,
  exceedsBalance,
  hasSettlingPayment,
  markAsPaid,
  markAsUnpaid,
  paymentSummary,
} from './payments'
import { payment } from './test-fixtures'

const TOTAL = 324_000

describe('markAsPaid', () => {
  it('records one settling payment for what is still owed, dated today', () => {
    const before = [payment('2026-12-03', 100_000)]
    const after = markAsPaid(before, TOTAL, '2026-12-09')
    expect(after).toHaveLength(2)
    expect(after[1]).toMatchObject({
      date: '2026-12-09',
      amountMinor: 224_000,
      settling: true,
      note: '',
    })
    expect(paymentSummary(after, TOTAL)).toMatchObject({ status: 'paid', paidOn: '2026-12-09' })
    expect(before).toHaveLength(1)
  })

  it('pays the whole total when nothing has been paid', () => {
    expect(markAsPaid([], TOTAL, '2026-12-09')[0]?.amountMinor).toBe(TOTAL)
  })

  it('adds nothing when nothing is owed', () => {
    const settled = [payment('2026-12-03', TOTAL)]
    expect(markAsPaid(settled, TOTAL, '2026-12-09')).toEqual(settled)
    expect(markAsPaid([], 0, '2026-12-09')).toEqual([])
  })
})

describe('markAsUnpaid', () => {
  it('removes only the payment that Mark as paid added', () => {
    const partial = payment('2026-12-03', 100_000)
    const paid = markAsPaid([partial], TOTAL, '2026-12-09')
    expect(hasSettlingPayment(paid)).toBe(true)

    const undone = markAsUnpaid(paid)
    expect(undone).toEqual([partial])
    expect(hasSettlingPayment(undone)).toBe(false)
    expect(paymentSummary(undone, TOTAL).status).toBe('partiallyPaid')
  })
})

describe('exceedsBalance', () => {
  it('flags a payment larger than what was still owed', () => {
    expect(exceedsBalance(224_001, TOTAL, 100_000)).toBe(true)
    expect(exceedsBalance(224_000, TOTAL, 100_000)).toBe(false)
    expect(exceedsBalance(1, TOTAL, TOTAL)).toBe(true)
    expect(exceedsBalance(0, TOTAL, TOTAL + 5)).toBe(false)
  })
})

describe('createPayment', () => {
  it('starts as an ordinary payment with a fresh id', () => {
    const a = createPayment('2026-12-02')
    expect(a).toMatchObject({ date: '2026-12-02', amountMinor: 0, note: '', settling: false })
    expect(createPayment('2026-12-02').id).not.toBe(a.id)
  })
})
