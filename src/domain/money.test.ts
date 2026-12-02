import { describe, expect, it } from 'vitest'
import {
  allocate,
  formatMinor,
  formatPercent,
  formatQuantity,
  lineAmount,
  mulDivRound,
  parseMinor,
  parsePercent,
  parseQuantity,
  percentOf,
} from './money'

describe('mulDivRound', () => {
  it('rounds .5 away from zero, not to even', () => {
    expect(mulDivRound(1, 1, 2)).toBe(1) // 0.5
    expect(mulDivRound(5, 1, 2)).toBe(3) // 2.5
    expect(mulDivRound(-1, 1, 2)).toBe(-1) // -0.5
    expect(mulDivRound(-5, 1, 2)).toBe(-3) // -2.5
  })

  it('rounds other fractions to the nearest', () => {
    expect(mulDivRound(5, 1, 4)).toBe(1) // 1.25
    expect(mulDivRound(7, 1, 4)).toBe(2) // 1.75
    expect(mulDivRound(-7, 1, 4)).toBe(-2)
  })

  it('keeps exact products beyond the safe-integer range in between', () => {
    // 1e11 × 1e9 = 1e20 would lose precision as a float.
    expect(mulDivRound(100_000_000_001, 1_000_000_000, 1_000_000_000)).toBe(100_000_000_001)
  })

  it('refuses results it cannot represent exactly, and division by zero', () => {
    expect(() => mulDivRound(1_000_000_000, 100_000_000_000, 1)).toThrow(RangeError)
    expect(() => mulDivRound(1, 1, 0)).toThrow(RangeError)
  })
})

describe('percentOf', () => {
  it('takes a percentage in thousandths of a percent', () => {
    expect(percentOf(300_000, 8_000)).toBe(24_000) // 8% of 3,000.00
    expect(percentOf(100_000, 12_500)).toBe(12_500) // 12.5% of 1,000.00
    expect(percentOf(12_345, 0)).toBe(0)
  })

  it('rounds .5 up', () => {
    expect(percentOf(50, 17_000)).toBe(9) // 17% of 0.50 = 0.085
    expect(percentOf(1, 50_000)).toBe(1) // 50% of 0.01
  })
})

describe('lineAmount', () => {
  it('multiplies a quantity in thousandths by a unit price', () => {
    expect(lineAmount(2_000, 150_000)).toBe(300_000)
    expect(lineAmount(1_500, 3_333)).toBe(5_000) // 4,999.5 → 5,000
    expect(lineAmount(0, 150_000)).toBe(0)
  })

  it('rounds .5 away from zero', () => {
    expect(lineAmount(1_500, 1)).toBe(2) // 1.5 × 0.01
    expect(lineAmount(2_500, 1)).toBe(3) // banker's rounding would give 2
    expect(lineAmount(333, 3)).toBe(1) // 0.999
  })
})

describe('allocate', () => {
  it('splits in proportion when it divides exactly', () => {
    expect(allocate(100, [3_000, 0, 1_000])).toEqual([75, 0, 25])
  })

  it('gives the leftover units to the largest remainders, earlier first on a tie', () => {
    expect(allocate(10, [1, 1, 1])).toEqual([4, 3, 3])
    expect(allocate(2, [1, 1, 1])).toEqual([1, 1, 0])
    // 7 × [2, 3, 5] / 10 = 1.4, 2.1, 3.5 → floors 1, 2, 3; one left goes to 3.5
    expect(allocate(7, [2, 3, 5])).toEqual([1, 2, 4])
  })

  it('handles nothing to split', () => {
    expect(allocate(0, [0, 0])).toEqual([0, 0])
    expect(allocate(0, [5, 5])).toEqual([0, 0])
    expect(allocate(0, [])).toEqual([])
  })

  it('refuses what cannot be split', () => {
    expect(() => allocate(5, [0, 0])).toThrow(RangeError)
    expect(() => allocate(5, [])).toThrow(RangeError)
    expect(() => allocate(-1, [1])).toThrow(RangeError)
    expect(() => allocate(1, [1, -1])).toThrow(RangeError)
  })

  it('always adds up to the total, with every part within one unit of its exact share', () => {
    let seed = 42
    const random = (max: number) => {
      seed = (seed * 48_271) % 2_147_483_647
      return seed % max
    }
    for (let run = 0; run < 500; run++) {
      const weights = Array.from({ length: 1 + random(12) }, () => random(1_000_000))
      const weightSum = weights.reduce((a, b) => a + b, 0)
      const total = weightSum === 0 ? 0 : random(1_000_000)
      const parts = allocate(total, weights)
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total)
      parts.forEach((part, i) => {
        const exact = weightSum === 0 ? 0 : (total * (weights[i] ?? 0)) / weightSum
        expect(Math.abs(part - exact)).toBeLessThan(1)
      })
    }
  })
})

describe('formatting', () => {
  it('formats minor units with grouping and fixed decimals', () => {
    expect(formatMinor(150_050, 2)).toBe('1,500.50')
    expect(formatMinor(324_000, 2)).toBe('3,240.00')
    expect(formatMinor(0, 2)).toBe('0.00')
    expect(formatMinor(5, 2)).toBe('0.05')
    expect(formatMinor(99_999, 2)).toBe('999.99')
    expect(formatMinor(-150, 2)).toBe('-1.50')
    expect(formatMinor(123_456_789_012, 2)).toBe('1,234,567,890.12')
    expect(formatMinor(1_234, 0)).toBe('1,234')
  })

  it('formats quantities without trailing zeros', () => {
    expect(formatQuantity(1_500)).toBe('1.5')
    expect(formatQuantity(2_000)).toBe('2')
    expect(formatQuantity(1)).toBe('0.001')
    expect(formatQuantity(0)).toBe('0')
    expect(formatQuantity(1_000_000)).toBe('1,000')
    expect(formatQuantity(1_234_560)).toBe('1,234.56')
  })

  it('formats percentages', () => {
    expect(formatPercent(8_000)).toBe('8%')
    expect(formatPercent(8_500)).toBe('8.5%')
    expect(formatPercent(17_000)).toBe('17%')
    expect(formatPercent(12_345)).toBe('12.345%')
    expect(formatPercent(0)).toBe('0%')
  })
})

describe('parsing', () => {
  it('accepts the ways people type money', () => {
    expect(parseMinor('1,200.50', 2)).toBe(120_050)
    expect(parseMinor('1200.5', 2)).toBe(120_050)
    expect(parseMinor(' 1 200 ', 2)).toBe(120_000)
    expect(parseMinor('.5', 2)).toBe(50)
    expect(parseMinor('5.', 2)).toBe(500)
    expect(parseMinor('0', 2)).toBe(0)
    expect(parseMinor('007', 2)).toBe(700)
  })

  it('rounds extra decimals half away from zero', () => {
    expect(parseMinor('1200.505', 2)).toBe(120_051)
    expect(parseMinor('1200.504', 2)).toBe(120_050)
    expect(parseMinor('0.995', 2)).toBe(100)
    expect(parseMinor('0.0049', 2)).toBe(0)
  })

  it('returns null for anything that is not a plain positive number', () => {
    for (const text of [
      '',
      ' ',
      '.',
      'abc',
      '-5',
      '+5',
      '1e3',
      '1.2.3',
      '12a',
      'NaN',
      'Infinity',
    ]) {
      expect(parseMinor(text, 2), text).toBeNull()
    }
    expect(parseMinor('99999999999999999999', 2)).toBeNull()
  })

  it('parses quantities to thousandths', () => {
    expect(parseQuantity('1.5')).toBe(1_500)
    expect(parseQuantity('2')).toBe(2_000)
    expect(parseQuantity('0.0005')).toBe(1)
    expect(parseQuantity('1,000')).toBe(1_000_000)
  })

  it('parses percentages with or without the sign', () => {
    expect(parsePercent('8')).toBe(8_000)
    expect(parsePercent('8.5%')).toBe(8_500)
    expect(parsePercent('17 %')).toBe(17_000)
    expect(parsePercent('%')).toBeNull()
  })
})
