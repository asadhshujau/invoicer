import { defineStore } from 'pinia'
import { computed, ref, shallowRef, toRaw } from 'vue'
import { dueDateForTerms, isIsoDate, todayIso } from '@/domain/dates'
import {
  createBlankInvoice,
  createLineItem,
  createNextInvoice,
  type NextInvoiceOptions,
} from '@/domain/defaults'
import { gstForPreset, titleAfterGstChange } from '@/domain/gst'
import {
  dropMissingImages,
  referencedAssetIds,
  type ImageSaveResult,
  type PreparedImage,
} from '@/domain/images'
import type {
  CurrencyCode,
  GstPreset,
  Invoice,
  LineItem,
  PageSize,
  Party,
  Payment,
  PaymentTerms,
} from '@/domain/invoice'
import { LIMITS } from '@/domain/invoice'
import { duplicateLineItem, isBlankLine, lineFitsLimits } from '@/domain/lines'
import { nextInvoiceNumber } from '@/domain/numbering'
import { createPayment, hasSettlingPayment, markAsPaid as settle } from '@/domain/payments'
import { computeTotals } from '@/domain/totals'
import { requestPersistentStorage } from '@/storage/db'
import {
  deleteStrayInvoices,
  deleteUnlessCurrent,
  loadCurrentInvoice,
  saveCurrentInvoice,
} from '@/storage/invoiceRepository'
import { useAssetsStore, type HeldImage } from './assets'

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

export type PaymentPatch = Partial<Pick<Payment, 'date' | 'amountMinor' | 'note'>>

/** A payment taken out (deleted, or by Mark as unpaid), and where it was. */
export interface RemovedPayment {
  payment: Payment
  index: number
}

/** What removeLogo took out, so restoreLogo can put it back. */
export interface RemovedLogo {
  side: PartySide
  image: HeldImage
}

/** The New dialog's checkboxes (PLAN.md §4.8). */
export type NewInvoiceChoice = Pick<NextInvoiceOptions, 'keepDetails' | 'keepClient'>

/** What startNewInvoice replaced, so undoNewInvoice can put it back in full. */
export interface ReplacedInvoice {
  invoice: Invoice
  /** Its images, kept in memory in case another tab clears them from storage. */
  images: HeldImage[]
  /** The id of the invoice New started in its place. */
  startedId: string
}

function isQuotaError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'QuotaExceededError'
}

export const useInvoiceStore = defineStore('invoice', () => {
  const assets = useAssetsStore()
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
  const canAddPayment = computed(() => invoice.value.payments.length < LIMITS.payments)
  /** Whether Mark as unpaid has a payment of its own to take back. */
  const canMarkUnpaid = computed(() => hasSettlingPayment(invoice.value.payments))
  /** The number New will give the next invoice. */
  const nextNumber = computed(() => nextInvoiceNumber(invoice.value.number))

  let loading: Promise<void> | null = null
  let inFlight: Promise<void> | null = null
  let persistenceRequested = false
  /**
   * The revision of the last change to the invoice's images, and the saved revision
   * the last sweep followed. A sweep is due when an image changed after that: one
   * removed during a save is still in the record that save wrote.
   */
  let imagesChangedAt = 0
  let sweptAfter = 0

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
      // The images load before the sheet shows, so they never pop in afterwards.
      const repaired = restored !== null && (await loadImages(restored))
      // A first visit starts blank and stores nothing until the first change.
      invoice.value = restored ?? createBlankInvoice()
      revision.value = repaired ? 1 : 0
      savedRevision.value = 0
      loadState.value = 'ready'
      // Clears what a page that closed too soon left behind: images whose removal was
      // not saved, and an invoice New replaced while its undo was still on offer.
      if (canPersist.value) void sweepImages(restored !== null ? deleteStrayInvoices : undefined)
    })()
    return loading
  }

  /**
   * Reads the invoice's images. One that is missing or damaged is dropped from the
   * invoice, so the sheet never offers to remove a logo it cannot show. Returns whether
   * the invoice changed. If storage fails here, the references are kept for next time.
   */
  async function loadImages(restored: Invoice): Promise<boolean> {
    try {
      const missing = await assets.load(referencedAssetIds(restored))
      return dropMissingImages(restored, new Set(missing))
    } catch (error) {
      console.error('Reading the invoice images failed', error)
      return false
    }
  }

  function sweepImages(first?: () => Promise<unknown>): Promise<void> {
    return assets.sweep(() => referencedAssetIds(invoice.value), first)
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
        // Images the saved invoice no longer uses are deleted now that it is stored.
        if (imagesChangedAt > sweptAfter) {
          sweptAfter = target
          void sweepImages()
        }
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

  function setPageSize(pageSize: PageSize): void {
    if (invoice.value.appearance.pageSize === pageSize) return
    change((draft) => {
      draft.appearance.pageSize = pageSize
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

  function findPayment(id: string): Payment | undefined {
    return invoice.value.payments.find((payment) => payment.id === id)
  }

  /**
   * Records a payment dated today, with no amount yet. Returns its id, or null when the
   * invoice already has as many payments as it may.
   */
  function addPayment(): string | null {
    if (!canAddPayment.value) return null
    const payment = createPayment(todayIso())
    change((draft) => {
      draft.payments.push(payment)
    })
    return payment.id
  }

  /** Changes a payment. Refused (false) for a date that is not one or an amount out of range. */
  function updatePayment(id: string, patch: PaymentPatch): boolean {
    const payment = findPayment(id)
    if (!payment) return false
    if (patch.date !== undefined && !isIsoDate(patch.date)) return false
    if (patch.amountMinor !== undefined) {
      const amount = patch.amountMinor
      if (!Number.isSafeInteger(amount) || amount < 0 || amount > LIMITS.amountMinor) return false
    }
    change(() => Object.assign(payment, patch))
    return true
  }

  function takePayments(predicate: (payment: Payment) => boolean): RemovedPayment[] {
    const removed = invoice.value.payments.flatMap((payment, index) =>
      predicate(payment) ? [{ payment: structuredClone(toRaw(payment)), index }] : [],
    )
    if (removed.length === 0) return []
    change((draft) => {
      draft.payments = draft.payments.filter((payment) => !predicate(payment))
    })
    return removed
  }

  function removePayment(id: string): RemovedPayment | null {
    return takePayments((payment) => payment.id === id)[0] ?? null
  }

  /** Undoes removePayment or markAsUnpaid, putting each payment back where it was. */
  function restorePayments(removed: readonly RemovedPayment[]): void {
    const missing = removed.filter(({ payment }) => !findPayment(payment.id))
    if (missing.length === 0) return
    change((draft) => {
      for (const { payment, index } of [...missing].sort((a, b) => a.index - b.index)) {
        draft.payments.splice(Math.min(index, draft.payments.length), 0, structuredClone(payment))
      }
    })
  }

  /**
   * Mark as paid (PLAN.md §4.6): one payment for whatever is still owed, dated today.
   * False when nothing is owed, or the invoice cannot take another payment.
   */
  function markAsPaid(): boolean {
    if (totals.value.balanceDueMinor === 0 || !canAddPayment.value) return false
    change((draft) => {
      draft.payments = settle(draft.payments, totals.value.totalMinor, todayIso())
    })
    return true
  }

  /** Mark as unpaid: takes back the payments Mark as paid added, for an undo to restore. */
  function markAsUnpaid(): RemovedPayment[] {
    return takePayments((payment) => payment.settling)
  }

  /** Frees an image's memory once nothing on the invoice shows it. */
  function releaseIfUnused(id: string): void {
    if (!referencedAssetIds(invoice.value).includes(id)) assets.release(id)
  }

  function attachLogo(side: PartySide, id: string): void {
    const previous = invoice.value[side].logoAssetId
    change((draft) => {
      draft[side].logoAssetId = id
    })
    imagesChangedAt = revision.value
    if (previous !== null && previous !== id) releaseIfUnused(previous)
  }

  async function storeLogo(
    side: PartySide,
    image: PreparedImage | HeldImage,
  ): Promise<ImageSaveResult> {
    try {
      await assets.add(image, {
        persist: canPersist.value,
        attach: (id) => attachLogo(side, id),
      })
      return 'ok'
    } catch (error) {
      console.error('Storing the logo failed', error)
      return isQuotaError(error) ? 'storageFull' : 'failed'
    }
  }

  /**
   * Adds a logo, or replaces the one there is (PLAN.md §4.4). The old image is deleted
   * from storage once the invoice without it is saved. If the image cannot be stored,
   * the invoice is left as it was.
   */
  function setLogo(side: PartySide, image: PreparedImage): Promise<ImageSaveResult> {
    return storeLogo(side, image)
  }

  /**
   * Removes a logo. Its image stays in memory for restoreLogo and is deleted from
   * storage once the invoice without it is saved. Returns null when there is no logo
   * to remove.
   */
  function removeLogo(side: PartySide): RemovedLogo | null {
    const id = invoice.value[side].logoAssetId
    if (id === null) return null
    const image = assets.hold(id)
    change((draft) => {
      draft[side].logoAssetId = null
    })
    imagesChangedAt = revision.value
    releaseIfUnused(id)
    return image ? { side, image } : null
  }

  /** Undoes removeLogo, storing the image again if it has been deleted meanwhile. */
  function restoreLogo(removed: RemovedLogo): Promise<ImageSaveResult> {
    return storeLogo(removed.side, removed.image)
  }

  /** Swaps in another invoice, freeing the memory of images it does not show. */
  function replaceInvoice(next: Invoice): void {
    const before = referencedAssetIds(invoice.value)
    invoice.value = next
    revision.value++
    imagesChangedAt = revision.value
    for (const id of before) releaseIfUnused(id)
  }

  /**
   * New (PLAN.md §4.8): starts the next invoice, keeping the business details, the
   * client's, both or neither.
   * The number always advances. The previous invoice and its images are returned for
   * undoNewInvoice; its stored record stays until discardPreviousInvoice.
   */
  function startNewInvoice(choice: NewInvoiceChoice): ReplacedInvoice {
    const previous = structuredClone(toRaw(invoice.value))
    const images = referencedAssetIds(previous).flatMap((id) => assets.hold(id) ?? [])
    const next = createNextInvoice(previous, choice)
    replaceInvoice(next)
    return { invoice: previous, images, startedId: next.id }
  }

  /**
   * Undoes New: puts the previous invoice back exactly as it was, with its images, and
   * deletes the one New started along with any image only it used. Resolves 'ok', or
   * why an image could not be stored again; the invoice is restored either way.
   */
  async function undoNewInvoice(replaced: ReplacedInvoice): Promise<ImageSaveResult> {
    if (invoice.value.id === replaced.invoice.id) return 'ok'
    // Called before the swap and awaited after it, so the images are in memory before
    // the sheet asks for them and in use before a sweep could look at them.
    const restoring = assets.restore(replaced.images, { persist: canPersist.value })
    replaceInvoice(structuredClone(replaced.invoice))
    let result: ImageSaveResult = 'ok'
    try {
      await restoring
    } catch (error) {
      console.error('Storing the images again failed', error)
      result = isQuotaError(error) ? 'storageFull' : 'failed'
    }
    if (canPersist.value) {
      await save()
      void sweepImages(() => deleteUnlessCurrent(replaced.startedId))
    }
    return result
  }

  /**
   * Called once New's undo is no longer on offer: deletes the previous invoice from
   * storage, and its images that nothing uses now (PLAN.md §5.3). The new invoice is
   * saved first; if that fails, the previous record stays, because the app still opens
   * to it.
   */
  async function discardPreviousInvoice(replaced: ReplacedInvoice): Promise<void> {
    if (!canPersist.value || invoice.value.id === replaced.invoice.id) return
    await save()
    await sweepImages(() => deleteUnlessCurrent(replaced.invoice.id))
  }

  return {
    invoice,
    totals,
    nextNumber,
    canAddLine,
    canAddPayment,
    canMarkUnpaid,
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
    setPageSize,
    addPayment,
    updatePayment,
    removePayment,
    restorePayments,
    markAsPaid,
    markAsUnpaid,
    setGst,
    setGstRate,
    addLine,
    updateLine,
    duplicateLine,
    removeLine,
    restoreLine,
    setLogo,
    removeLogo,
    restoreLogo,
    startNewInvoice,
    undoNewInvoice,
    discardPreviousInvoice,
  }
})
