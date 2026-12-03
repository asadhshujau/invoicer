import { useUiStore } from '@/stores/ui'
import type { Pagination } from './usePagination'
import { usePrint } from './usePrint'
import { useRememberInvoice } from './useRememberInvoice'

/**
 * The ways out of the app as a PDF (PLAN.md §4.7). A phone's primary action builds the
 * file (Save PDF); a computer's opens the print view (Export PDF), after a one-time hint
 * about choosing "Save as PDF". Either can fall back to the other. The root component,
 * which provides the pagination, passes it in. Opening the print view remembers the
 * client and the lines (PLAN.md §4.12, §4.13), as saving the file does.
 */
export function useExport(pagination?: Pagination) {
  const ui = useUiStore()
  const remember = useRememberInvoice()
  const { print } = usePrint(pagination)

  function savePdfFile(): void {
    ui.printDialog = null
    ui.exportSheetOpen = true
  }

  async function openPrintView(): Promise<void> {
    ui.printDialog = null
    const opened = await print()
    if (opened) remember()
    else ui.printDialog = 'blocked'
  }

  /** Export PDF on a computer. */
  function exportPdf(): void {
    if (ui.printHintSeen) void openPrintView()
    else ui.printDialog = 'hint'
  }

  return { savePdfFile, openPrintView, exportPdf }
}
