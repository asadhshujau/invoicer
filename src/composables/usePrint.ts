import { onScopeDispose, watchEffect } from 'vue'
import { exportTitle } from '@/domain/fileName'
import { PAGE_SIZES } from '@/domain/page'
import { useInvoiceStore } from '@/stores/invoice'
import { usePagination, type Pagination } from './usePagination'

/**
 * The print view (PLAN.md §5.5): the browser prints the paged view, one page per sheet
 * of paper, with no margin of its own so it adds no header or footer text.
 */

/**
 * Keeps printing ready at all times, so Ctrl/Cmd+P works as well as the button: the
 * page rule follows the invoice's page size, and while printing the document title is
 * the invoice's name, which browsers offer as the file name. Call once, in the root.
 */
export function usePrintSetup(): void {
  const store = useInvoiceStore()

  const pageRule = document.createElement('style')
  pageRule.dataset.printPage = ''
  document.head.append(pageRule)
  watchEffect(() => {
    const { widthMm, heightMm } = PAGE_SIZES[store.invoice.appearance.pageSize]
    pageRule.textContent = `@page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }`
  })

  let savedTitle: string | null = null
  function onBeforePrint(): void {
    savedTitle ??= document.title
    document.title = exportTitle(store.invoice)
  }
  function onAfterPrint(): void {
    if (savedTitle !== null) document.title = savedTitle
    savedTitle = null
  }
  window.addEventListener('beforeprint', onBeforePrint)
  window.addEventListener('afterprint', onAfterPrint)

  onScopeDispose(() => {
    pageRule.remove()
    window.removeEventListener('beforeprint', onBeforePrint)
    window.removeEventListener('afterprint', onAfterPrint)
  })
}

/** How long to wait for a print view before concluding the browser ignored the request. */
const PRINT_OPEN_TIMEOUT_MS = 2000

export function canPrint(): boolean {
  return typeof window.print === 'function'
}

/**
 * Opens the print view once the pages are ready. Resolves false when the browser did
 * not open one (some phone browsers ignore the request), so the app can offer the PDF
 * file instead.
 */
export function usePrint(pagination: Pagination = usePagination()): {
  print: () => Promise<boolean>
} {
  async function print(): Promise<boolean> {
    if (!canPrint()) return false
    await pagination.settle()
    let opened = false
    const onOpen = () => {
      opened = true
    }
    window.addEventListener('beforeprint', onOpen, { once: true })
    try {
      // On a computer this returns once the print view closes; on a phone, at once.
      window.print()
      if (opened) return true
      await new Promise((resolve) => setTimeout(resolve, PRINT_OPEN_TIMEOUT_MS))
      return opened
    } finally {
      window.removeEventListener('beforeprint', onOpen)
    }
  }

  return { print }
}
