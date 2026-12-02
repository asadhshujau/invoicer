import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { getMeta, setMeta } from '@/storage/meta'

/**
 * Interface state that is not part of the invoice: which panels are open, the phone's
 * Edit / Preview switch, and the undo toast. All of it starts fresh with every page load,
 * except whether the print hint has been seen, which is kept in storage.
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
  /** Editing, or the phone's Preview of the real pages. */
  const view = ref<'edit' | 'preview'>('edit')
  /** The sheet that builds the PDF file, with Save and Share. */
  const exportSheetOpen = ref(false)
  /** The print dialog showing: the one-time hint, or the message that printing failed. */
  const printDialog = ref<'hint' | 'blocked' | null>(null)
  /** Whether the one-time "Save as PDF" hint has been shown (PLAN.md §4.7). */
  const printHintSeen = ref(false)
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

  /** Reads whether the print hint was seen. Without storage, it counts as not seen. */
  async function loadPrintHint(): Promise<void> {
    try {
      printHintSeen.value = (await getMeta('printHintSeen')) === true
    } catch {
      printHintSeen.value = false
    }
  }

  /** Remembers that the print hint was seen. If storage fails, it is shown again next visit. */
  async function markPrintHintSeen(): Promise<void> {
    printHintSeen.value = true
    try {
      await setMeta('printHintSeen', true)
    } catch {
      // Not worth troubling anyone over: the hint simply shows again.
    }
  }

  return {
    view,
    exportSheetOpen,
    printDialog,
    printHintSeen,
    loadPrintHint,
    markPrintHintSeen,
    settingsSheetOpen,
    settingsPanelOpen,
    toast,
    offerUndo,
    undo,
    dismissToast,
  }
})
