import { describe, expect, it } from 'vitest'
import { sortSummaries, summarizeInvoice, summaryMatches, type InvoiceSummary } from './invoiceList'
import { FIXED_TODAY, invoiceWith, line, payment } from './test-fixtures'

const summary = (overrides: Partial<InvoiceSummary>): InvoiceSummary => ({
  id: 'x',
  number: 'INV-0001',
  client: '',
  issueDate: '2026-12-01',
  createdAt: '2026-12-01T09:00:00Z',
  totalMinor: 0,
  balanceDueMinor: 0,
  currency: 'MVR',
  status: 'blank',
  ...overrides,
})

describe('summarizeInvoice', () => {
  // 1 × 100.00 + 8% GST = 108.00
  const owing = (overrides = {}) =>
    invoiceWith({ items: [line(1000, 10_000)], dueDate: '2026-12-10', ...overrides })

  it('gives the number, client, total and balance', () => {
    const result = summarizeInvoice(
      owing({ number: ' INV-0004 ', to: { ...invoiceWith().to, name: ' Book Corner ' } }),
      FIXED_TODAY,
    )
    expect(result).toMatchObject({
      number: 'INV-0004',
      client: 'Book Corner',
      totalMinor: 10_800,
      balanceDueMinor: 10_800,
      status: 'unpaid',
    })
  })

  it('says where each invoice stands', () => {
    expect(summarizeInvoice(invoiceWith(), FIXED_TODAY).status).toBe('blank')
    expect(summarizeInvoice(owing(), FIXED_TODAY).status).toBe('unpaid')
    expect(summarizeInvoice(owing(), '2026-12-11').status).toBe('overdue')
    const part = owing({ payments: [payment('2026-12-02', 5_000)] })
    expect(summarizeInvoice(part, FIXED_TODAY).status).toBe('partlyPaid')
    expect(summarizeInvoice(part, '2026-12-11').status).toBe('overdue')
    const paid = owing({ payments: [payment('2026-12-02', 10_800)] })
    expect(summarizeInvoice(paid, '2026-12-11').status).toBe('paid')
  })
})

describe('sortSummaries', () => {
  it('puts the newest first, by invoice date and then by when it was made', () => {
    const sorted = sortSummaries([
      summary({ id: 'old', issueDate: '2026-11-01' }),
      summary({ id: 'later', issueDate: '2026-12-01', createdAt: '2026-12-01T10:00:00Z' }),
      summary({ id: 'new', issueDate: '2026-12-03' }),
      summary({ id: 'earlier', issueDate: '2026-12-01', createdAt: '2026-12-01T08:00:00Z' }),
    ])
    expect(sorted.map((each) => each.id)).toEqual(['new', 'later', 'earlier', 'old'])
  })
})

describe('summaryMatches', () => {
  it('matches every word typed, in the number or the client, ignoring case', () => {
    const shop = summary({ number: 'INV-0012', client: 'Book Corner' })
    expect(summaryMatches(shop, 'book')).toBe(true)
    expect(summaryMatches(shop, '0012 corner')).toBe(true)
    expect(summaryMatches(shop, 'novelty')).toBe(false)
  })
})
