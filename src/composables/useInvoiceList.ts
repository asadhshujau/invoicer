import { useInvoicesStore } from '@/stores/invoices'
import { useUiStore } from '@/stores/ui'

/** Opens the invoice list (PLAN.md §4.14), read afresh: another tab may have changed it. */
export function useInvoiceList() {
  const invoices = useInvoicesStore()
  const ui = useUiStore()

  async function openList(): Promise<void> {
    await invoices.load()
    ui.invoicesSheetOpen = true
  }

  return { openList }
}
