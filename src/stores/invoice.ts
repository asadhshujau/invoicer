import { defineStore } from 'pinia'
import { computed, ref, shallowRef, toRaw } from 'vue'
import { dueDateForTerms, isIsoDate } from '@/domain/dates'
import { createBlankInvoice, createLineItem } from '@/domain/defaults'
import { gstForPreset, titleAfterGstChange } from '@/domain/gst'
import type {
  CurrencyCode,
  GstPreset,
  Invoice,
  LineItem,
  Party,
  PaymentTerms,
} from '@/domain/invoice'
import { LIMITS } from '@/domain/invoice'
import { duplicateLineItem, isBlankLine, lineFitsLimits } from '@/domain/lines'
import { computeTotals } from '@/domain/totals'
import { requestPersistentStorage } from '@/storage/db'
import { loadCurrentInvoice, saveCurrentInvoice } from '@/storage/invoiceRepository'

/**
 * The invoice being edited: the single source of truth in memory (PLAN.md §5.1).
 * Components read `invoice` and change it only through the actions here. Every action
 * bumps `revision`; useAutosave watches it and calls save().
 */

export type LoadState = 'loading' | 'ready'

/**
 * Why changes may not be kept, decided at startup.
 * - unavailable: IndexedDB cannot be used; the app works in memory only.
 * - newerVersion: the stored invoice came from a newer app; it is left alone and
 *   nothing is saved until the page is reloaded.
 * - unreadable: the stored invoice is damaged; it is left in place and a blank one is
 *   started and saved under a new id.
 */
export type StorageIssue = 'unavailable' | 'newerVersion' | 'unreadable'

/** The last save failed: the device is out of space, or something else went wrong. */
export type SaveError = 'storageFull' | 'failed'

/** 'off' when changes cannot be kept at all (see StorageIssue). */
export type SaveState = 'saved' | 'pending' | 'saving' | 'error' | 'off'

export type PartySide = 'from' | 'to'
export type DetailsPatch = Partial<
  Pick<Invoice, 'title' | 'number' | 'reference' | 'notes' | 'paymentDetails' | 'terms'>
>
export type PartyPatch = Partial<Omit<Party, 'logoAssetId'>>
export type LinePatch = Partial<Omit<LineItem, 'id'>>

/** What removeLine took out, so restoreLine can put it back. */
export interface RemovedLine {
  line: LineItem
  index: number
  /** The blank line added in its place when it was the only one. */
  replacementId: string | null
}

function isQuotaError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'QuotaExceededError'
}

export const useInvoiceStore = defineStore('invoice', () => {
  // A placeholder until load() finishes; the sheet is not shown before then.
  const invoice = ref<Invoice>(createBlankInvoice())
  const loadState = ref<LoadState>('loading')
  const storageIssue = shallowRef<StorageIssue | null>(null)

  /** Goes up by one with every change; savedRevision is the last one written. */
  const revision = ref(0)
  const savedRevision = ref(0)
  const saving = ref(false)
  const saveError = shallowRef<SaveError | null>(null)

  const ready = computed(() => loadState.value === 'ready')
  const canPersist = computed(
    () => storageIssue.value !== 'unavailable' && storageIssue.value !== 'newerVersion',
  )
  const hasUnsavedChanges = computed(() => revision.value !== savedRevision.value)
  const saveState = computed<SaveState>(() => {
    if (!canPersist.value) return 'off'
    if (saving.value) return 'saving'
    if (saveError.value) return 'error'
    return hasUnsavedChanges.value ? 'pending' : 'saved'
  })

  /** Every calculated number on the sheet (PLAN.md §4.5). */
  const totals = computed(() => computeTotals(invoice.value))
  const canAddLine = computed(() => invoice.value.items.length < LIMITS.items)

  let loading: Promise<void> | null = null
  let inFlight: Promise<void> | null = null
  let persistenceRequested = false

  /** Restores the last invoice (PLAN.md §5.3). Safe to call more than once. */
  function load(): Promise<void> {
    loading ??= (async () => {
      let restored: Invoice | null = null
      try {
        const stored = await loadCurrentInvoice()
        if (stored.status === 'found') restored = stored.invoice
        else if (stored.status === 'newer') storageIssue.value = 'newerVersion'
        else if (stored.status === 'invalid') storageIssue.value = 'unreadable'
      } catch (error) {
        console.error('Invoice storage is unavailable', error)
        storageIssue.value = 'unavailable'
      }
      // A first visit starts blank and stores nothing until the first change.
      invoice.value = restored ?? createBlankInvoice()
      revision.value = 0
      savedRevision.value = 0
      loadState.value = 'ready'
    })()
    return loading
  }

  /** Writes the invoice if it has unsaved changes. Saves never overlap. */
  async function save(): Promise<void> {
    if (inFlight) {
      await inFlight
      return save()
    }
    if (!ready.value || !canPersist.value || !hasUnsavedChanges.value) return

    const target = revision.value
    saving.value = true
    inFlight = (async () => {
      try {
        await saveCurrentInvoice(invoice.value)
        savedRevision.value = target
        saveError.value = null
        if (!persistenceRequested) {
          persistenceRequested = true
          void requestPersistentStorage()
        }
      } catch (error) {
        console.error('Saving the invoice failed', error)
        saveError.value = isQuotaError(error) ? 'storageFull' : 'failed'
      } finally {
        saving.value = false
        inFlight = null
      }
    })()
    await inFlight
  }

  function change(recipe: (draft: Invoice) => void): void {
    recipe(invoice.value)
    invoice.value.updatedAt = new Date().toISOString()
    revision.value++
  }

  function findLine(id: string): LineItem | undefined {
    return invoice.value.items.find((item) => item.id === id)
  }

  function updateDetails(patch: DetailsPatch): void {
    change((draft) => Object.assign(draft, patch))
  }

  function updateParty(side: PartySide, patch: PartyPatch): void {
    change((draft) => Object.assign(draft[side], patch))
  }

  /** Sets the invoice date; a payment-terms preset moves the due date with it. */
  function setIssueDate(date: string): void {
    if (!isIsoDate(date)) return
    change((draft) => {
      draft.issueDate = date
      draft.dueDate = dueDateForTerms(date, draft.paymentTerms, draft.dueDate)
    })
  }

  /** Picking a preset sets the due date; Custom keeps the date there is. */
  function setPaymentTerms(terms: PaymentTerms): void {
    change((draft) => {
      draft.paymentTerms = terms
      draft.dueDate = dueDateForTerms(draft.issueDate, terms, draft.dueDate)
    })
  }

  /** Editing the due date by hand switches the terms to Custom. null clears it. */
  function setDueDate(date: string | null): void {
    if (date !== null && !isIsoDate(date)) return
    change((draft) => {
      draft.dueDate = date
      draft.paymentTerms = 'custom'
    })
  }

  /** Switching currency never converts the typed numbers. */
  function setCurrency(currency: CurrencyCode): void {
    if (invoice.value.currency === currency) return
    change((draft) => {
      draft.currency = currency
    })
  }

  /** A GST preset, or null for No GST. A default title follows the change. */
  function setGst(preset: GstPreset | null): void {
    change((draft) => {
      draft.gst = preset === null ? null : gstForPreset(preset, draft.gst)
      draft.title = titleAfterGstChange(draft.title, draft.gst)
    })
  }

  /** A typed rate makes the GST custom. Ignored with No GST or beyond 100%. */
  function setGstRate(rateMilliPercent: number): void {
    const valid =
      Number.isSafeInteger(rateMilliPercent) &&
      rateMilliPercent >= 0 &&
      rateMilliPercent <= LIMITS.rateMilliPercent
    if (!invoice.value.gst || !valid) return
    change((draft) => {
      draft.gst = { preset: 'custom', rateMilliPercent }
    })
  }

  /**
   * Adds an empty line after `afterId`, or at the end. Returns its id, or null when the
   * invoice already has as many lines as it may.
   */
  function addLine(afterId?: string): string | null {
    if (!canAddLine.value) return null
    const line = createLineItem()
    change((draft) => {
      const index = afterId ? draft.items.findIndex((item) => item.id === afterId) : -1
      draft.items.splice(index === -1 ? draft.items.length : index + 1, 0, line)
    })
    return line.id
  }

  /**
   * Changes a line. A quantity and price that would break LIMITS are refused, because
   * the invoice could not be stored. Returns whether the change was made.
   */
  function updateLine(id: string, patch: LinePatch): boolean {
    const current = findLine(id)
    if (!current) return false
    const next = { ...current, ...patch }
    if (!lineFitsLimits(next.quantityMilli, next.unitPriceMinor)) return false
    change(() => {
      const line = findLine(id)
      if (line) Object.assign(line, patch)
    })
    return true
  }

  /** Copies a line to just below it. Returns the copy's id, or null. */
  function duplicateLine(id: string): string | null {
    const index = invoice.value.items.findIndex((item) => item.id === id)
    const original = invoice.value.items[index]
    if (!original || !canAddLine.value) return null
    const copy = duplicateLineItem(original)
    change((draft) => {
      draft.items.splice(index + 1, 0, copy)
    })
    return copy.id
  }

  /**
   * Removes a line. At least one line always exists, so removing the only one leaves a
   * blank line in its place. Returns what restoreLine needs to undo it.
   */
  function removeLine(id: string): RemovedLine | null {
    const index = invoice.value.items.findIndex((item) => item.id === id)
    const line = invoice.value.items[index]
    if (!line) return null
    const removed: RemovedLine = { line: structuredClone(toRaw(line)), index, replacementId: null }
    change((draft) => {
      draft.items.splice(index, 1)
      if (draft.items.length === 0) {
        const blank = createLineItem()
        removed.replacementId = blank.id
        draft.items.push(blank)
      }
    })
    return removed
  }

  /**
   * Undoes removeLine. The blank stand-in goes again if nothing was typed into it.
   * A line that is somehow back already is left alone.
   */
  function restoreLine(removed: RemovedLine): void {
    if (findLine(removed.line.id)) return
    change((draft) => {
      const stand = draft.items.findIndex((item) => item.id === removed.replacementId)
      const standIn = draft.items[stand]
      if (standIn && isBlankLine(standIn)) draft.items.splice(stand, 1)
      const index = Math.min(removed.index, draft.items.length)
      draft.items.splice(index, 0, structuredClone(removed.line))
    })
  }

  return {
    invoice,
    totals,
    canAddLine,
    loadState,
    storageIssue,
    revision,
    saveError,
    ready,
    canPersist,
    hasUnsavedChanges,
    saveState,
    load,
    save,
    updateDetails,
    updateParty,
    setIssueDate,
    setPaymentTerms,
    setDueDate,
    setCurrency,
    setGst,
    setGstRate,
    addLine,
    updateLine,
    duplicateLine,
    removeLine,
    restoreLine,
  }
})
