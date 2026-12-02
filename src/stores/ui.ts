import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'

/**
 * Interface state that is not part of the invoice: which panels are open and the undo
 * toast. Nothing here is stored; it starts fresh with every page load.
 */

export interface UndoToast {
  /** Changes with every toast, so a new one replaces the last instead of merging. */
  id: number
  message: string
  undo: () => void
}

/** How long an undo stays on offer. */
export const UNDO_DURATION_MS = 8000

export const useUiStore = defineStore('ui', () => {
  /** The settings bottom sheet, on phones and tablets. */
  const settingsSheetOpen = ref(false)
  /** The settings side panel, on computers. */
  const settingsPanelOpen = ref(true)
  const toast = shallowRef<UndoToast | null>(null)
  let nextToastId = 1

  /** Shows "<message> · Undo". A newer offer replaces an older one. */
  function offerUndo(message: string, undo: () => void): void {
    toast.value = { id: nextToastId++, message, undo }
  }

  /**
   * Runs an offer's undo, once. Takes the offer itself rather than reading `toast`,
   * because the toast may already have closed by the time its button's click arrives.
   */
  const undone = new WeakSet<UndoToast>()
  function undo(offer: UndoToast): void {
    if (toast.value?.id === offer.id) toast.value = null
    if (undone.has(offer)) return
    undone.add(offer)
    offer.undo()
  }

  function dismissToast(id: number): void {
    if (toast.value?.id === id) toast.value = null
  }

  return {
    settingsSheetOpen,
    settingsPanelOpen,
    toast,
    offerUndo,
    undo,
    dismissToast,
  }
})
