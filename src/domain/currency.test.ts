import { describe, expect, it } from 'vitest'
import {
  canShowReportingEquivalent,
  CURRENCIES,
  CURRENCY_CODES,
  DEFAULT_CURRENCY,
  formatMoney,
  formatMoneyWithCode,
  parseMoney,
  toReportingCurrency,
} from './currency'

describe('currencies', () => {
  it('offers MVR and USD, defaulting to MVR', () => {
    expect(CURRENCY_CODES).toEqual(['MVR', 'USD'])
    expect(DEFAULT_CURRENCY).toBe('MVR')
    expect(CURRENCIES.MVR.decimals).toBe(2)
    expect(CURRENCIES.USD.decimals).toBe(2)
  })

  it('formats and parses through the currency decimals', () => {
    expect(formatMoney(324_000, 'MVR')).toBe('3,240.00')
    expect(formatMoneyWithCode(324_000, 'MVR')).toBe('MVR 3,240.00')
    expect(formatMoneyWithCode(1_050, 'USD')).toBe('USD 10.50')
    expect(parseMoney('3,240', 'MVR')).toBe(324_000)
    expect(parseMoney('10.5', 'USD')).toBe(1_050)
  })
})

describe('reporting equivalent', () => {
  it('is offered for USD invoices only', () => {
    expect(canShowReportingEquivalent('USD')).toBe(true)
    expect(canShowReportingEquivalent('MVR')).toBe(false)
  })

  it('converts at a rate with four decimals, rounding once', () => {
    expect(toReportingCurrency(10_000, 'USD', 154_200)).toBe(154_200) // $100 × 15.42
    expect(toReportingCurrency(3, 'USD', 154_250)).toBe(46) // 46.275
    expect(toReportingCurrency(1, 'USD', 155_000)).toBe(16) // 15.5 rounds up
    expect(toReportingCurrency(0, 'USD', 154_200)).toBe(0)
  })
})
