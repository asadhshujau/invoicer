import { describe, expect, it } from 'vitest'
import {
  accentTint,
  ACCENT_PRESETS,
  contrastRatio,
  DARK_ON_ACCENT,
  isAccentColor,
  isReadableOnPaper,
  LIGHT_ON_ACCENT,
  onAccentColor,
} from './color'
import { DEFAULT_ACCENT } from './defaults'

describe('accent colours', () => {
  it('accepts #rrggbb only', () => {
    expect(isAccentColor('#3046b3')).toBe(true)
    expect(isAccentColor('#3046B3')).toBe(true)
    expect(isAccentColor('#fff')).toBe(false)
    expect(isAccentColor('3046b3')).toBe(false)
    expect(isAccentColor('#3046b3ff')).toBe(false)
    expect(isAccentColor('red')).toBe(false)
  })

  it('starts the presets with the default, each readable as text on white', () => {
    expect(ACCENT_PRESETS[0]?.color).toBe(DEFAULT_ACCENT)
    for (const preset of ACCENT_PRESETS) {
      expect(isAccentColor(preset.color)).toBe(true)
      expect(contrastRatio(preset.color, '#ffffff')).toBeGreaterThanOrEqual(4.5)
    }
    expect(new Set(ACCENT_PRESETS.map((preset) => preset.color)).size).toBe(ACCENT_PRESETS.length)
  })

  it('measures contrast as WCAG does', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })

  it('puts white text on a dark accent and dark text on a light one', () => {
    expect(onAccentColor('#3046b3')).toBe(LIGHT_ON_ACCENT)
    expect(onAccentColor('#ffd400')).toBe(DARK_ON_ACCENT)
    expect(onAccentColor('#e8f0ff')).toBe(DARK_ON_ACCENT)
    // Whichever it picks reads at AA for large text on every preset and a sample of others.
    for (const color of [...ACCENT_PRESETS.map((p) => p.color), '#ff0000', '#00ff00', '#808080']) {
      expect(contrastRatio(color, onAccentColor(color))).toBeGreaterThanOrEqual(3)
    }
  })

  it('flags a colour too light to read on white paper', () => {
    expect(isReadableOnPaper('#3046b3')).toBe(true)
    expect(isReadableOnPaper('#ffd400')).toBe(false)
  })
})

describe('accentTint', () => {
  it('mixes the accent with white', () => {
    expect(accentTint('#000000', 0)).toBe('#ffffff')
    expect(accentTint('#000000', 1)).toBe('#000000')
    expect(accentTint('#3046b3', 0.1)).toBe('#eaedf7')
  })

  it('stays dark enough behind ink text for every preset', () => {
    for (const preset of ACCENT_PRESETS) {
      expect(contrastRatio(accentTint(preset.color, 0.08), '#16181d')).toBeGreaterThan(12)
    }
  })
})
