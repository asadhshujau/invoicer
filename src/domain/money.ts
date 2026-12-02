/**
 * Integer money arithmetic and the shared number formatter (PLAN.md §5.2).
 *
 * Every amount is an integer in minor units. Products go through BigInt so an
 * intermediate value never loses precision, and each result is rounded once,
 * half away from zero.
 */

/** Divides with rounding half away from zero. */
function divRound(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new RangeError('Division by zero')
  const negative = numerator < 0n !== denominator < 0n
  const n = numerator < 0n ? -numerator : numerator
  const d = denominator < 0n ? -denominator : denominator
  const q = (2n * n + d) / (2n * d)
  return negative ? -q : q
}

function toSafeNumber(value: bigint): number {
  const n = Number(value)
  if (!Number.isSafeInteger(n)) throw new RangeError(`Amount out of range: ${value}`)
  return n
}

/** round(a × b ÷ divisor), half away from zero. */
export function mulDivRound(a: number, b: number, divisor: number): number {
  return toSafeNumber(divRound(BigInt(a) * BigInt(b), BigInt(divisor)))
}

/** Thousandths of a percent in one whole: 100% = 100 000. */
export const MILLI_PERCENT_SCALE = 100_000

/** round(amount × rate%), with the rate in thousandths of a percent. */
export function percentOf(amountMinor: number, rateMilliPercent: number): number {
  return mulDivRound(amountMinor, rateMilliPercent, MILLI_PERCENT_SCALE)
}

/** Quantity × unit price, rounded once to minor units. */
export function lineAmount(quantityMilli: number, unitPriceMinor: number): number {
  return mulDivRound(quantityMilli, unitPriceMinor, 1000)
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

/**
 * Splits `total` across `weights` in proportion, using the largest-remainder method,
 * so the parts always add up to exactly `total`. Ties go to the earlier weight.
 * `total` and every weight must be zero or positive.
 */
export function allocate(total: number, weights: readonly number[]): number[] {
  if (total < 0 || weights.some((w) => w < 0)) {
    throw new RangeError('allocate takes a non-negative total and weights')
  }
  const weightSum = BigInt(sum(weights))
  if (weightSum === 0n) {
    if (total !== 0) throw new RangeError('Cannot spread an amount over zero weights')
    return weights.map(() => 0)
  }

  const t = BigInt(total)
  const shares = weights.map((w, index) => {
    const exact = t * BigInt(w)
    return { index, floor: exact / weightSum, remainder: exact % weightSum }
  })

  let leftover = t - shares.reduce((acc, s) => acc + s.floor, 0n)
  const byRemainder = [...shares].sort((a, b) =>
    a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1,
  )
  const result = shares.map((s) => s.floor)
  for (const share of byRemainder) {
    if (leftover === 0n) break
    result[share.index] = share.floor + 1n
    leftover -= 1n
  }
  return result.map(toSafeNumber)
}

// ---------------------------------------------------------------------------
// Formatting. Built by hand rather than with Intl so output is identical in every
// browser and never depends on the device's locale settings.

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/**
 * Formats a scaled integer as a decimal: formatScaled(150050, 2) → "1,500.50".
 * `minDecimals` below `decimals` trims trailing zeros down to that many.
 */
export function formatScaled(value: number, decimals: number, minDecimals = decimals): string {
  const sign = value < 0 ? '-' : ''
  const digits = Math.abs(value)
    .toString()
    .padStart(decimals + 1, '0')
  const whole = digits.slice(0, digits.length - decimals)
  let fraction = digits.slice(digits.length - decimals)
  while (fraction.length > minDecimals && fraction.endsWith('0')) {
    fraction = fraction.slice(0, -1)
  }
  return sign + groupThousands(whole) + (fraction ? `.${fraction}` : '')
}

/** "1,500.00" — use currencyDecimals() for the currency's decimals. */
export function formatMinor(amountMinor: number, decimals: number): string {
  return formatScaled(amountMinor, decimals)
}

/** 1500 → "1.5", 2000 → "2", 1_000_000 → "1,000". */
export function formatQuantity(quantityMilli: number): string {
  return formatScaled(quantityMilli, 3, 0)
}

/** 8000 → "8%", 8500 → "8.5%". */
export function formatPercent(rateMilliPercent: number): string {
  return `${formatScaled(rateMilliPercent, 3, 0)}%`
}

// ---------------------------------------------------------------------------
// Parsing what people type. Accepts "1,200.50", "1200.5", " 1 200 ", ".5".
// Extra decimal places are rounded half away from zero. Negative numbers and
// anything that is not a plain number give null.

/** Parses a decimal string into an integer scaled by 10^decimals, or null. */
export function parseScaled(text: string, decimals: number): number | null {
  const cleaned = text.replace(/[\s,]/g, '')
  const match = /^(\d*)(?:\.(\d*))?$/.exec(cleaned)
  if (!match) return null
  const whole = match[1] ?? ''
  const fraction = match[2] ?? ''
  if (whole === '' && fraction === '') return null

  const kept = fraction.slice(0, decimals).padEnd(decimals, '0')
  const roundUp = (fraction[decimals] ?? '0') >= '5'
  const scaled = BigInt(whole + kept || '0') + (roundUp ? 1n : 0n)
  const n = Number(scaled)
  return Number.isSafeInteger(n) ? n : null
}

export function parseMinor(text: string, decimals: number): number | null {
  return parseScaled(text, decimals)
}

export function parseQuantity(text: string): number | null {
  return parseScaled(text, 3)
}

/** "8" → 8000, "8.5%" → 8500. */
export function parsePercent(text: string): number | null {
  return parseScaled(text.replace(/%\s*$/, ''), 3)
}
