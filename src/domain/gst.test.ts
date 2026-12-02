import { describe, expect, it } from 'vitest'
import {
  DEFAULT_GST,
  DEFAULT_SERVICE_CHARGE,
  defaultTitle,
  GST_PRESETS,
  gstForPreset,
  titleAfterGstChange,
} from './gst'

describe('GST presets', () => {
  it('defaults to 8% general', () => {
    expect(DEFAULT_GST).toEqual({ preset: 'general', rateMilliPercent: 8_000 })
    expect(GST_PRESETS.tourism.rateMilliPercent).toBe(17_000)
  })

  it('applies a preset rate, and a custom rate starts from the current one', () => {
    expect(gstForPreset('tourism', DEFAULT_GST)).toEqual({
      preset: 'tourism',
      rateMilliPercent: 17_000,
    })
    expect(gstForPreset('general', { preset: 'custom', rateMilliPercent: 12_000 })).toEqual(
      DEFAULT_GST,
    )
    expect(gstForPreset('custom', { preset: 'tourism', rateMilliPercent: 17_000 })).toEqual({
      preset: 'custom',
      rateMilliPercent: 17_000,
    })
    expect(gstForPreset('custom', null)).toEqual({ preset: 'custom', rateMilliPercent: 8_000 })
  })

  it('starts service charge at 10% with GST charged on it', () => {
    expect(DEFAULT_SERVICE_CHARGE).toEqual({ rateMilliPercent: 10_000, gstApplies: true })
  })
})

describe('document title', () => {
  it('is TAX INVOICE with GST and INVOICE without', () => {
    expect(defaultTitle(DEFAULT_GST)).toBe('TAX INVOICE')
    expect(defaultTitle(null)).toBe('INVOICE')
  })

  it('follows the GST switch while it is a default title', () => {
    expect(titleAfterGstChange('TAX INVOICE', null)).toBe('INVOICE')
    expect(titleAfterGstChange('INVOICE', DEFAULT_GST)).toBe('TAX INVOICE')
    expect(titleAfterGstChange(' Tax invoice ', null)).toBe('INVOICE')
  })

  it('keeps a title the person wrote', () => {
    expect(titleAfterGstChange('Pro forma', null)).toBe('Pro forma')
    expect(titleAfterGstChange('Pro forma', DEFAULT_GST)).toBe('Pro forma')
  })
})
