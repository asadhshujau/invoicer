import { computed, type ComputedRef } from 'vue'
import { accentTint, onAccentColor } from '@/domain/color'
import { useInvoiceStore } from '@/stores/invoice'

/** How far the tint behind a panel goes towards the accent. */
const TINT = 0.08

/**
 * The sheet's colours from the invoice's accent (PLAN.md §4.10), as CSS variables for any
 * element that holds a sheet: --accent, --on-accent for text on it, and --accent-tint
 * for a pale panel. The sheet takes its brand colour from these only.
 */
export function useSheetColors(): ComputedRef<Record<string, string>> {
  const store = useInvoiceStore()
  return computed(() => {
    const accent = store.invoice.appearance.accent
    return {
      '--accent': accent,
      '--on-accent': onAccentColor(accent),
      '--accent-tint': accentTint(accent, TINT),
    }
  })
}
