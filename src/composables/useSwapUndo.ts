import type { ImageSaveResult } from '@/domain/images'
import { useInvoicesStore } from '@/stores/invoices'
import { useInvoiceStore, type ReplacedInvoice } from '@/stores/invoice'
import { NEW_INVOICE_UNDO_MS, useUiStore } from '@/stores/ui'

/** Why the undone invoice's images could not be stored again, and what to do. */
const IMAGE_PROBLEMS: Record<Exclude<ImageSaveResult, 'ok'>, string> = {
  storageFull:
    'The previous invoice is back, but its logo or signature couldn’t be saved because this device is low on storage. Free up some space, then add them again, or they will be missing next time.',
  failed:
    'The previous invoice is back, but its logo or signature couldn’t be saved. Add them again, or they will be missing next time.',
}

/**
 * The undo for anything that opens another invoice in place of this one: New, Duplicate,
 * Import backup and Load example (PLAN.md §4.8, §4.10, §4.14). The open invoice was saved
 * first and stays in the list; the undo stays on offer for longer, puts it back with its
 * images, and deletes what was started.
 */
export function useSwapUndo() {
  const store = useInvoiceStore()
  const invoices = useInvoicesStore()
  const ui = useUiStore()

  async function undo(replaced: ReplacedInvoice): Promise<void> {
    const result = await store.undoNewInvoice(replaced)
    void invoices.load()
    if (result !== 'ok') {
      ui.backupDialog = {
        kind: 'problem',
        title: 'Images not saved',
        message: IMAGE_PROBLEMS[result],
      }
    }
  }

  /** `alsoUndo` takes back anything else the swap changed, such as clients a backup added. */
  function offerSwapUndo(message: string, replaced: ReplacedInvoice, alsoUndo?: () => void): void {
    void invoices.load()
    ui.offerUndo(
      message,
      () => {
        alsoUndo?.()
        void undo(replaced)
      },
      { durationMs: NEW_INVOICE_UNDO_MS },
    )
  }

  /** The open invoice could not be saved, so nothing took its place. */
  function showNotSaved(what: string): void {
    ui.backupDialog = {
      kind: 'problem',
      title: 'Invoice not saved',
      message: `The open invoice couldn’t be saved, so ${what}. Free up some space on this device, then try again.`,
    }
  }

  return { offerSwapUndo, showNotSaved }
}
