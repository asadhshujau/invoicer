import type { Gst, GstPreset, GstTreatment, ServiceCharge } from './invoice'

/**
 * GST rates and wording, defined once (PLAN.md §4.5). Rates are thousandths of a
 * percent. Nothing here is enforced: the app accepts any invoice.
 */

export interface GstPresetInfo {
  preset: GstPreset
  label: string
  /** null for a custom rate, which the person types in. */
  rateMilliPercent: number | null
}

export const GST_PRESETS: Record<GstPreset, GstPresetInfo> = {
  general: { preset: 'general', label: 'General', rateMilliPercent: 8_000 },
  tourism: { preset: 'tourism', label: 'Tourism', rateMilliPercent: 17_000 },
  custom: { preset: 'custom', label: 'Custom', rateMilliPercent: null },
}

export const DEFAULT_GST: Gst = { preset: 'general', rateMilliPercent: 8_000 }

/** Service charge is off by default; switching it on starts here. */
export const DEFAULT_SERVICE_CHARGE: ServiceCharge = { rateMilliPercent: 10_000, gstApplies: true }

export const GST_TREATMENTS: Record<GstTreatment, { label: string }> = {
  standard: { label: 'Standard' },
  zeroRated: { label: 'Zero-rated' },
  exempt: { label: 'Exempt' },
}

/** GST settings for a preset. A custom rate starts from the current rate. */
export function gstForPreset(preset: GstPreset, current: Gst | null): Gst {
  const rate = GST_PRESETS[preset].rateMilliPercent
  return {
    preset,
    rateMilliPercent: rate ?? current?.rateMilliPercent ?? DEFAULT_GST.rateMilliPercent,
  }
}

export const TAX_INVOICE_TITLE = 'TAX INVOICE'
export const PLAIN_INVOICE_TITLE = 'INVOICE'

export function defaultTitle(gst: Gst | null): string {
  return gst ? TAX_INVOICE_TITLE : PLAIN_INVOICE_TITLE
}

/**
 * The title after GST is switched on or off: a default title follows the switch, a
 * title the person wrote stays as it is.
 */
export function titleAfterGstChange(currentTitle: string, gst: Gst | null): string {
  const isDefault = [TAX_INVOICE_TITLE, PLAIN_INVOICE_TITLE].includes(
    currentTitle.trim().toUpperCase(),
  )
  return isDefault ? defaultTitle(gst) : currentTitle
}
