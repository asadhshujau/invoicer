import type { CurrencyCode } from './invoice'
import { formatMinor, formatScaled, mulDivRound, parseMinor, parseScaled } from './money'

export interface Currency {
  code: CurrencyCode
  /** Shown in the settings, e.g. "Maldivian rufiyaa". */
  name: string
  decimals: number
}

/**
 * The one place currencies are described. Adding a currency later is one entry here
 * plus the code in CurrencyCode.
 */
export const CURRENCIES: Record<CurrencyCode, Currency> = {
  MVR: { code: 'MVR', name: 'Maldivian rufiyaa', decimals: 2 },
  USD: { code: 'USD', name: 'US dollar', decimals: 2 },
}

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[]

export const DEFAULT_CURRENCY: CurrencyCode = 'MVR'

/** GST is reported in rufiyaa, so foreign-currency invoices may show an MVR equivalent. */
export const REPORTING_CURRENCY: CurrencyCode = 'MVR'

/** Exchange rates are stored × 10 000 (4 decimal places). */
export const EXCHANGE_RATE_DECIMALS = 4

/** 154200 → "15.42". At least two decimals, at most four. */
export function formatExchangeRate(rateE4: number): string {
  return formatScaled(rateE4, EXCHANGE_RATE_DECIMALS, 2)
}

/** "15.42" → 154200, or null for text that is not a number. */
export function parseExchangeRate(text: string): number | null {
  return parseScaled(text, EXCHANGE_RATE_DECIMALS)
}

export function currencyDecimals(code: CurrencyCode): number {
  return CURRENCIES[code].decimals
}

/** "3,240.00" */
export function formatMoney(amountMinor: number, code: CurrencyCode): string {
  return formatMinor(amountMinor, currencyDecimals(code))
}

/** "MVR 3,240.00" */
export function formatMoneyWithCode(amountMinor: number, code: CurrencyCode): string {
  return `${code} ${formatMoney(amountMinor, code)}`
}

export function parseMoney(text: string, code: CurrencyCode): number | null {
  return parseMinor(text, currencyDecimals(code))
}

/** True when an invoice in this currency can show an MVR equivalent. */
export function canShowReportingEquivalent(code: CurrencyCode): boolean {
  return code !== REPORTING_CURRENCY
}

/**
 * Converts minor units of `from` into minor units of the reporting currency, with the
 * rate given as reporting-currency units per `from` unit × 10 000. Rounded once.
 */
export function toReportingCurrency(
  amountMinor: number,
  from: CurrencyCode,
  rateE4: number,
): number {
  const decimalShift = currencyDecimals(REPORTING_CURRENCY) - currencyDecimals(from)
  const scale = 10 ** EXCHANGE_RATE_DECIMALS
  return decimalShift >= 0
    ? mulDivRound(amountMinor, rateE4 * 10 ** decimalShift, scale)
    : mulDivRound(amountMinor, rateE4, scale * 10 ** -decimalShift)
}
