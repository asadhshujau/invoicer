import { computed, type ComputedRef } from 'vue'
import { PAGE_SIZES } from '@/domain/page'
import { useInvoiceStore } from '@/stores/invoice'

/**
 * CSS variables for the invoice's page size, read by the sheet and its skeleton:
 * --page-width and --page-height in mm, and --page-ratio for aspect-ratio.
 */
export function usePageStyle(): ComputedRef<Record<string, string>> {
  const store = useInvoiceStore()
  return computed(() => {
    const page = PAGE_SIZES[store.invoice.appearance.pageSize]
    return {
      '--page-width': `${page.widthMm}mm`,
      '--page-height': `${page.heightMm}mm`,
      '--page-ratio': `${page.widthMm} / ${page.heightMm}`,
    }
  })
}
