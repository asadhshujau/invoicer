import { describe, expect, it } from 'vitest'
import {
  addDays,
  compareIsoDates,
  dueDateForTerms,
  formatDate,
  isIsoDate,
  isOverdue,
  todayIso,
} from './dates'

describe('ISO dates', () => {
  it('accepts real calendar dates only', () => {
    expect(isIsoDate('2026-12-02')).toBe(true)
    expect(isIsoDate('2028-02-29')).toBe(true)
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('2026-13-01')).toBe(false)
    expect(isIsoDate('2026-1-01')).toBe(false)
    expect(isIsoDate('2026-12-02T00:00:00Z')).toBe(false)
    expect(isIsoDate('')).toBe(false)
  })

  it('takes today from the device calendar, not UTC', () => {
    // 00:30 local is still the previous day in UTC for anyone east of Greenwich.
    expect(todayIso(new Date(2026, 11, 2, 0, 30))).toBe('2026-12-02')
    expect(todayIso(new Date(2026, 11, 2, 23, 59))).toBe('2026-12-02')
    expect(todayIso(new Date(2027, 0, 9))).toBe('2027-01-09')
  })

  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-12-30', 7)).toBe('2027-01-06')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-12-02', 0)).toBe('2026-12-02')
    expect(() => addDays('nope', 1)).toThrow(RangeError)
  })

  it('compares', () => {
    expect(compareIsoDates('2026-12-01', '2026-12-02')).toBeLessThan(0)
    expect(compareIsoDates('2027-01-01', '2026-12-31')).toBeGreaterThan(0)
    expect(compareIsoDates('2026-12-02', '2026-12-02')).toBe(0)
  })

  it('formats as "2 Dec 2026"', () => {
    expect(formatDate('2026-12-02')).toBe('2 Dec 2026')
    expect(formatDate('2026-09-15')).toBe('15 Sep 2026')
    expect(formatDate('not a date')).toBe('not a date')
  })
})

describe('payment terms', () => {
  it('sets the due date from the invoice date', () => {
    expect(dueDateForTerms('2026-12-02', 'receipt', null)).toBe('2026-12-02')
    expect(dueDateForTerms('2026-12-02', 'net7', null)).toBe('2026-12-09')
    expect(dueDateForTerms('2026-12-02', 'net15', null)).toBe('2026-12-17')
    expect(dueDateForTerms('2026-12-02', 'net30', '2026-12-05')).toBe('2027-01-01')
  })

  it('keeps the typed due date for Custom', () => {
    expect(dueDateForTerms('2026-12-02', 'custom', '2026-12-20')).toBe('2026-12-20')
    expect(dueDateForTerms('2026-12-02', 'custom', null)).toBeNull()
  })

  it('leaves the due date alone when the invoice date is not a date', () => {
    expect(dueDateForTerms('', 'net7', '2026-12-20')).toBe('2026-12-20')
  })
})

describe('isOverdue', () => {
  it('is true only after the due date with money owed', () => {
    expect(isOverdue('2026-12-01', 100, '2026-12-02')).toBe(true)
    expect(isOverdue('2026-12-02', 100, '2026-12-02')).toBe(false)
    expect(isOverdue('2026-12-01', 0, '2026-12-02')).toBe(false)
    expect(isOverdue(null, 100, '2026-12-02')).toBe(false)
  })
})
