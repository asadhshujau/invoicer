import { useClientsStore } from '@/stores/clients'
import { useInvoiceStore } from '@/stores/invoice'
import { useSavedItemsStore } from '@/stores/savedItems'

/**
 * Remembers the client and the lines of the invoice being exported, for the next one
 * (PLAN.md §4.12, §4.13): called when a PDF is saved or shared, or the print view opens.
 */
export function useRememberInvoice(): () => void {
  const store = useInvoiceStore()
  const clients = useClientsStore()
  const items = useSavedItemsStore()
  return () => {
    void clients.remember(store.invoice.to)
    void items.remember(store.invoice.items, store.invoice.currency)
  }
}
