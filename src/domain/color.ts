/**
 * The sheet's accent colour (PLAN.md §4.10): the preset swatches, and the colour of text
 * set on it, worked out for contrast so it stays readable whatever colour is picked.
 * Colours are #rrggbb.
 */

export interface AccentPreset {
  name: string
  color: string
}

/** Each reads as text on white at WCAG AA (4.5:1 or more). The first is the default. */
export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { name: 'Indigo', color: '#3046b3' },
  { name: 'Ocean', color: '#0b6492' },
  { name: 'Teal', color: '#0f6e66' },
  { name: 'Green', color: '#2f6b2f' },
  { name: 'Amber', color: '#a14c08' },
  { name: 'Crimson', color: '#b4232c' },
  { name: 'Plum', color: '#7a2a8c' },
  { name: 'Graphite', color: '#363b45' },
]

/** Text on an accent background: white, or a near-black matching the sheet's ink. */
export const LIGHT_ON_ACCENT = '#ffffff'
export const DARK_ON_ACCENT = '#16181d'

const HEX = /^#[0-9a-f]{6}$/i

export function isAccentColor(value: string): boolean {
  return HEX.test(value)
}

function channels(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
}

/** WCAG relative luminance, from 0 (black) to 1 (white). */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ]
  return (light + 0.05) / (dark + 0.05)
}

/** The text colour with more contrast on the accent. */
export function onAccentColor(accent: string): string {
  return contrastRatio(accent, LIGHT_ON_ACCENT) >= contrastRatio(accent, DARK_ON_ACCENT)
    ? LIGHT_ON_ACCENT
    : DARK_ON_ACCENT
}

/**
 * Below this, accent-coloured text (the title, the column headings) is hard to read on
 * white paper: the settings say so. 3:1 is WCAG AA for large text such as the title.
 */
export const MIN_ACCENT_CONTRAST = 3

export function isReadableOnPaper(accent: string): boolean {
  return contrastRatio(accent, '#ffffff') >= MIN_ACCENT_CONTRAST
}

/**
 * The accent mixed with white, `amount` of the way to the accent (0 to 1): a pale tint
 * for panels behind text. A plain #rrggbb, so the PDF capture needs no colour mixing.
 */
export function accentTint(accent: string, amount: number): string {
  const mix = (channel: number) => Math.round(255 + (channel - 255) * amount)
  return `#${channels(accent)
    .map((channel) => mix(channel).toString(16).padStart(2, '0'))
    .join('')}`
}
