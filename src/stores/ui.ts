import { defineStore } from 'pinia'
import type { HeldImage } from './assets'
import { ref, shallowRef } from 'vue'
import type { ChecklistField } from '@/domain/checklist'
import type { ClientDetails } from '@/domain/clients'
import type { Invoice } from '@/domain/invoice'
import type { ItemDetails } from '@/domain/savedItems'
import { getMeta, setMeta } from '@/storage/meta'
import { readThemePreference, writeThemePreference, type ThemePreference } from '@/storage/prefs'

export type { ThemePreference }

/**
 * Interface state that is not part of the invoice: which panels are open, the phone's
 * Edit / Preview switch, and the undo toast. All of it starts fresh with every page load,
 * except whether the print hint has been seen, which is kept in storage.
 */

export interface UndoToast {
  /** Changes with every toast, so a new one replaces the last instead of merging. */
  id: number
  message: string
  /** null for a toast that only tells (notify), with no Undo button. */
  undo: (() => void) | null
  /** How long it stays on offer, in milliseconds. */
  durationMs: number
  /** Called once if the offer ends without being taken. */
  onExpire?: () => void
}

/**
 * The backup dialog: a checked backup waiting for the person to confirm the import, or
 * why a file could not be used (or a backup made).
 */
export type BackupDialog =
  | {
      kind: 'confirm'
      /** The backup's invoices not here yet, the one that was open first if it is new. */
      invoices: Invoice[]
      /** How many invoices the backup holds in all. */
      inFile: number
      images: HeldImage[]
      skippedImages: number
      /** The backup's saved clients, added to the list unless already there. */
      clients: ClientDetails[]
      /** The backup's saved items, added to the list unless already there. */
      items: ItemDetails[]
    }
  | { kind: 'problem'; title: string; message: string }

export interface UndoOptions {
  durationMs?: number
  /**
   * Runs when the offer ends without an undo: it timed out, was swiped away, or a newer
   * offer replaced it. An undo can still arrive just after (see undo()), so this must
   * not destroy what the undo needs.
   */
  onExpire?: () => void
}

/** How long an undo stays on offer. */
export const UNDO_DURATION_MS = 8000
/** How long a toast that only tells stays. */
export const NOTICE_DURATION_MS = 5000
/** New clears the whole invoice, so its undo stays longer (PLAN.md §4.8). */
export const NEW_INVOICE_UNDO_MS = 10_000
/** Long enough for screen readers to notice the live region was emptied. */
const ANNOUNCE_DELAY_MS = 50

export const useUiStore = defineStore('ui', () => {
  /** The settings bottom sheet, on phones and tablets. */
  const settingsSheetOpen = ref(false)
  /** A field to focus once the settings sheet has closed (the GST checklist). */
  const fieldToFocus = ref<ChecklistField | null>(null)
  /** The settings side panel, on computers. */
  const settingsPanelOpen = ref(true)
  /** Editing, or the phone's Preview of the real pages. */
  const view = ref<'edit' | 'preview'>('edit')
  /** The sheet that builds the PDF file, with Save and Share. */
  const exportSheetOpen = ref(false)
  /** The New invoice confirm dialog (PLAN.md §4.8). */
  const newInvoiceDialogOpen = ref(false)
  /** The invoice list (PLAN.md §4.14). */
  const invoicesSheetOpen = ref(false)
  /** The print dialog showing: the one-time hint, or the message that printing failed. */
  const printDialog = ref<'hint' | 'blocked' | null>(null)
  /** Whether the one-time "Save as PDF" hint has been shown (PLAN.md §4.7). */
  const printHintSeen = ref(false)
  /** Light, dark, or following the system (PLAN.md §4.10). Read before the app shows. */
  const theme = ref<ThemePreference>(readThemePreference())
  const backupDialog = shallowRef<BackupDialog | null>(null)
  /** The list of keyboard shortcuts, from the menu on a computer. */
  const shortcutsDialogOpen = ref(false)
  /**
   * A short message for screen readers, read out politely (LiveAnnouncer): what changed
   * when nothing visible says so, like a line moved by keyboard.
   */
  const announcement = ref('')
  const toast = shallowRef<UndoToast | null>(null)
  let nextToastId = 1

  const undone = new WeakSet<UndoToast>()
  const ended = new WeakSet<UndoToast>()

  function end(offer: UndoToast): void {
    if (undone.has(offer) || ended.has(offer)) return
    ended.add(offer)
    offer.onExpire?.()
  }

  /** Shows "<message> · Undo". A newer offer replaces an older one, which ends. */
  function offerUndo(message: string, undo: () => void, options: UndoOptions = {}): void {
    const previous = toast.value
    toast.value = {
      id: nextToastId++,
      message,
      undo,
      durationMs: options.durationMs ?? UNDO_DURATION_MS,
      onExpire: options.onExpire,
    }
    if (previous) end(previous)
  }

  /**
   * Shows a short message with no action, such as "Updated with changes from another tab".
   * Like an undo offer, it replaces the toast showing, which ends.
   */
  function notify(message: string): void {
    const previous = toast.value
    toast.value = { id: nextToastId++, message, undo: null, durationMs: NOTICE_DURATION_MS }
    if (previous) end(previous)
  }

  /**
   * Runs an offer's undo, once. Takes the offer itself rather than reading `toast`,
   * because the toast may already have closed by the time its button's click arrives.
   */
  function undo(offer: UndoToast): void {
    if (toast.value?.id === offer.id) toast.value = null
    if (undone.has(offer) || !offer.undo) return
    undone.add(offer)
    offer.undo()
  }

  function dismissToast(id: number): void {
    const offer = toast.value
    if (offer?.id !== id) return
    toast.value = null
    end(offer)
  }

  /**
   * Reads a message out. Cleared first, so the same words twice are read twice: a live
   * region announces a change, not a value.
   */
  let announcing: ReturnType<typeof setTimeout> | undefined
  function announce(message: string): void {
    clearTimeout(announcing)
    announcement.value = ''
    announcing = setTimeout(() => {
      announcement.value = message
    }, ANNOUNCE_DELAY_MS)
  }

  /** Chooses the theme. If it cannot be stored, it still applies for this visit. */
  function setTheme(next: ThemePreference): void {
    theme.value = next
    writeThemePreference(next)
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
    fieldToFocus,
    settingsPanelOpen,
    newInvoiceDialogOpen,
    invoicesSheetOpen,
    theme,
    setTheme,
    backupDialog,
    shortcutsDialogOpen,
    announcement,
    announce,
    toast,
    offerUndo,
    notify,
    undo,
    dismissToast,
  }
})
