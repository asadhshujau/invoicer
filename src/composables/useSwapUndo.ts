import type { ImageSaveResult } from '@/domain/images'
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
 * The undo for anything that puts a whole invoice in place of this one: New, Import
 * backup and Load example (PLAN.md §4.8, §4.10). It stays on offer for longer, puts the
 * previous invoice back with its images, and says so if the images could not be stored
 * again. Once it is gone, the previous invoice is deleted from storage.
 */
export function useSwapUndo() {
  const store = useInvoiceStore()
  const ui = useUiStore()

  async function undo(replaced: ReplacedInvoice): Promise<void> {
    const result = await store.undoNewInvoice(replaced)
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
    const undoAll = () => {
      alsoUndo?.()
      void undo(replaced)
    }
    ui.offerUndo(message, undoAll, {
      durationMs: NEW_INVOICE_UNDO_MS,
      onExpire: () => void store.discardPreviousInvoice(replaced),
    })
  }

  return { offerSwapUndo }
}
