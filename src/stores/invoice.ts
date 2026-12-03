import { defineStore } from 'pinia'
import { computed, ref, shallowRef, toRaw } from 'vue'
import { buildBackup, type BackupExtras, type BackupFile } from '@/domain/backup'
import { clientDetails, type ClientDetails } from '@/domain/clients'
import { dueDateForTerms, isIsoDate, todayIso } from '@/domain/dates'
import {
  createBlankInvoice,
  createDuplicateInvoice,
  createLineItem,
  createNextInvoice,
  type NextInvoiceOptions,
} from '@/domain/defaults'
import { createExampleInvoice } from '@/domain/example'
import { DEFAULT_SERVICE_CHARGE, gstForPreset, titleAfterGstChange } from '@/domain/gst'
import {
  dropClientLogo,
  dropMissingImages,
  referencedAssetIds,
  type ImageSaveResult,
  type PreparedImage,
} from '@/domain/images'
import { isAccentColor } from '@/domain/color'
import type {
  CurrencyCode,
  Discount,
  ExtraCharge,
  GstPreset,
  Invoice,
  LineItem,
  PageSize,
  Party,
  Payment,
  PaymentTerms,
  ServiceCharge,
  TemplateName,
} from '@/domain/invoice'
import { LIMITS, withinLimit } from '@/domain/invoice'
import { newId } from '@/domain/ids'
import { duplicateLineItem, isBlankLine, lineFitsLimits } from '@/domain/lines'
import { createPayment, hasSettlingPayment, markAsPaid as settle } from '@/domain/payments'
import { computeTotals } from '@/domain/totals'
import { itemAsLinePatch, type ItemDetails } from '@/domain/savedItems'
import { sameInvoice } from '@/domain/schema'
import { requestPersistentStorage } from '@/storage/db'
import {
  deleteUnlessCurrent,
  invoiceRepository,
  loadCurrentInvoice,
  saveCurrentInvoice,
  setCurrentInvoice,
} from '@/storage/invoiceRepository'
import { tabChannel } from '@/storage/tabSync'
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

export type ExtraChargePatch = Partial<Pick<ExtraCharge, 'label' | 'amountMinor'>>

/** A charge without GST taken out, and where it was. */
export interface RemovedExtraCharge {
  charge: ExtraCharge
  index: number
}

/** Where an image sits: the seller's logo, or the signature. */
export type ImageSlot = 'logo' | 'signature'

/** An image taken out of its slot, with the signer's name for a signature. */
export interface RemovedImage {
  slot: ImageSlot
  image: HeldImage
  signerName: string
}

/** What removeLogo took out, so restoreLogo can put it back. */
export interface RemovedLogo {
  image: HeldImage
}

/** The New dialog's checkboxes (PLAN.md §4.8). */
export type NewInvoiceChoice = Pick<NextInvoiceOptions, 'keepDetails' | 'keepClient'>

/**
 * What New, Duplicate, Load example or an import replaced, so undoNewInvoice can put it
 * back in full and delete what they started.
 */
export interface ReplacedInvoice {
  invoice: Invoice
  /** Its images, kept in memory in case another tab clears them from storage. */
  images: HeldImage[]
  /** The invoices started or imported in its place: the one shown first. */
  startedIds: string[]
}

/** An invoice deleted from the list (PLAN.md §4.14), kept so the delete can be undone. */
export interface DeletedInvoice {
  invoice: Invoice
  /** Its images, read before it went, in case a sweep clears them meanwhile. */
  images: HeldImage[]
  /** It was the open invoice, so another was shown in its place. */
  wasOpen: boolean
  /** The blank invoice started in its place, when there was no other to open. */
  startedId: string | null
}

/** Why opening, duplicating or starting an invoice did not happen. */
export type SwitchProblem = 'notSaved' | 'unreadable'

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
  /**
   * Another tab has saved since this one last read or wrote the invoice, so what is shown
   * here may be out of date (PLAN.md §4.11). refresh() catches up.
   */
  const stale = ref(false)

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
  const canAddExtraCharge = computed(() => invoice.value.extraCharges.length < LIMITS.extraCharges)
  /** Whether Mark as unpaid has a payment of its own to take back. */
  const canMarkUnpaid = computed(() => hasSettlingPayment(invoice.value.payments))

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
      // Only the seller has a logo: a client logo from an older invoice is dropped, and
      // saved without it, so its image is cleared too.
      const withoutClientLogo = restored !== null && dropClientLogo(restored)
      // The images load before the sheet shows, so they never pop in afterwards.
      const repaired = (restored !== null && (await loadImages(restored))) || withoutClientLogo
      // A first visit starts blank and stores nothing until the first change.
      invoice.value = restored ?? createBlankInvoice()
      revision.value = repaired ? 1 : 0
      // The dropped client logo's image goes once the invoice without it is saved.
      if (withoutClientLogo) imagesChangedAt = revision.value
      savedRevision.value = 0
      loadState.value = 'ready'
      if (canPersist.value) {
        tabChannel().onSavedElsewhere(() => {
          stale.value = true
        })
      }
      // Clears images a page that closed too soon left behind: removed, or used only by an
      // invoice deleted while its undo was on offer.
      if (canPersist.value) void sweepImages()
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
        // `stale` stays as it is: another tab may have saved since. If not, refresh()
        // finds this tab's own copy stored and changes nothing.
        tabChannel().announceSaved(invoice.value.id)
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

  /**
   * Another tab saved (PLAN.md §4.11): shows the stored invoice in place of this one,
   * with its images. Changes this tab has not saved yet are never thrown away: they are
   * kept, and saving them makes them the latest for the other tabs instead. Resolves true
   * when what is shown changed.
   */
  async function refresh(): Promise<boolean> {
    if (!ready.value || !canPersist.value) return false
    stale.value = false
    if (inFlight) await inFlight
    if (hasUnsavedChanges.value) return false
    const startedAt = revision.value

    let stored: Awaited<ReturnType<typeof loadCurrentInvoice>>
    try {
      stored = await loadCurrentInvoice()
    } catch (error) {
      console.error('Reading the invoice another tab saved failed', error)
      return false
    }
    if (stored.status === 'newer') {
      // A newer version of the app is open in another tab: stop saving over its work.
      storageIssue.value = 'newerVersion'
      return false
    }
    if (stored.status !== 'found') return false
    const next = stored.invoice
    const current = invoice.value
    // This tab's own save is the latest: there is nothing to catch up with.
    if (sameInvoice(next, current)) return false

    const withoutClientLogo = dropClientLogo(next)
    const repaired = (await loadImages(next)) || withoutClientLogo
    // Edited here while reading: this tab's change is the newer one, and it saves.
    if (revision.value !== startedAt) return false

    const shown = referencedAssetIds(current)
    invoice.value = next
    revision.value++
    // Nothing to save, unless reading it repaired it.
    savedRevision.value = repaired ? revision.value - 1 : revision.value
    for (const id of shown) releaseIfUnused(id)
    return true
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

  /**
   * Fills Bill to with a saved client's details, replacing what was there (PLAN.md
   * §4.12). Returns the details it replaced, so the change can be undone with this again.
   */
  function fillClient(details: ClientDetails): ClientDetails {
    const previous = clientDetails(invoice.value.to)
    change((draft) => Object.assign(draft.to, clientDetails(details)))
    return previous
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

  /**
   * "Show MVR equivalent" (PLAN.md §4.5): the rate as MVR per USD × 10 000, or null for
   * off. A rate of zero or beyond LIMITS is refused (false).
   */
  function setExchangeRate(rateE4: number | null): boolean {
    if (rateE4 !== null && (!withinLimit(rateE4, LIMITS.mvrPerUsdE4) || rateE4 === 0)) return false
    if (invoice.value.mvrPerUsdE4 === rateE4) return true
    change((draft) => {
      draft.mvrPerUsdE4 = rateE4
    })
    return true
  }

  /** Service charge on (10%, with GST on it) or off (PLAN.md §4.5). */
  function setServiceChargeOn(on: boolean): void {
    if ((invoice.value.serviceCharge !== null) === on) return
    change((draft) => {
      draft.serviceCharge = on ? { ...DEFAULT_SERVICE_CHARGE } : null
    })
  }

  /** Changes the service charge's rate or its GST switch. Refused when it is off or out of range. */
  function updateServiceCharge(patch: Partial<ServiceCharge>): boolean {
    if (!invoice.value.serviceCharge) return false
    const rate = patch.rateMilliPercent
    if (rate !== undefined && !withinLimit(rate, LIMITS.rateMilliPercent)) return false
    change((draft) => {
      if (draft.serviceCharge) Object.assign(draft.serviceCharge, patch)
    })
    return true
  }

  /**
   * The discount (PLAN.md D3) as a percentage or a fixed amount, or null for none. Its
   * value means a different thing for each kind, so it starts again at zero with a new one.
   */
  function setDiscountKind(kind: Discount['kind'] | null): void {
    if ((invoice.value.discount?.kind ?? null) === kind) return
    change((draft) => {
      draft.discount = kind === null ? null : { kind, value: 0 }
    })
  }

  /** Thousandths of a percent, or minor units, as the kind says. Refused out of range. */
  function setDiscountValue(value: number): boolean {
    const discount = invoice.value.discount
    if (!discount) return false
    const max = discount.kind === 'percent' ? LIMITS.rateMilliPercent : LIMITS.amountMinor
    if (!withinLimit(value, max)) return false
    change((draft) => {
      if (draft.discount) draft.discount.value = value
    })
    return true
  }

  function findExtraCharge(id: string): ExtraCharge | undefined {
    return invoice.value.extraCharges.find((charge) => charge.id === id)
  }

  /** Adds a charge without GST, such as Green Tax. Returns its id, or null at the limit. */
  function addExtraCharge(): string | null {
    if (!canAddExtraCharge.value) return null
    const charge: ExtraCharge = { id: newId(), label: '', amountMinor: 0 }
    change((draft) => {
      draft.extraCharges.push(charge)
    })
    return charge.id
  }

  function updateExtraCharge(id: string, patch: ExtraChargePatch): boolean {
    const charge = findExtraCharge(id)
    if (!charge) return false
    const amount = patch.amountMinor
    if (amount !== undefined && !withinLimit(amount, LIMITS.amountMinor)) return false
    change(() => Object.assign(charge, patch))
    return true
  }

  function removeExtraCharge(id: string): RemovedExtraCharge | null {
    const index = invoice.value.extraCharges.findIndex((charge) => charge.id === id)
    const charge = invoice.value.extraCharges[index]
    if (!charge) return null
    const removed = { charge: structuredClone(toRaw(charge)), index }
    change((draft) => {
      draft.extraCharges.splice(index, 1)
    })
    return removed
  }

  function restoreExtraCharge(removed: RemovedExtraCharge): void {
    if (findExtraCharge(removed.charge.id) || !canAddExtraCharge.value) return
    change((draft) => {
      const index = Math.min(removed.index, draft.extraCharges.length)
      draft.extraCharges.splice(index, 0, structuredClone(removed.charge))
    })
  }

  function setTemplate(template: TemplateName): void {
    if (invoice.value.appearance.template === template) return
    change((draft) => {
      draft.appearance.template = template
    })
  }

  /** The sheet's brand colour, as #rrggbb. Anything else is refused (false). */
  function setAccent(color: string): boolean {
    if (!isAccentColor(color)) return false
    const accent = color.toLowerCase()
    if (invoice.value.appearance.accent === accent) return true
    change((draft) => {
      draft.appearance.accent = accent
    })
    return true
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
    if (!invoice.value.gst || !withinLimit(rateMilliPercent, LIMITS.rateMilliPercent)) return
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
   * Adds a saved item as a line (PLAN.md §4.13), filling in the last line when nobody has
   * typed into it, else as a new line at the end. The quantity is the line's own (1 for a
   * new one). Returns the line's id, or null when there is no room for another line.
   */
  function addSavedItem(item: ItemDetails): string | null {
    const last = invoice.value.items.at(-1)
    const target = last && isBlankLine(last) ? last : null
    if (!target && !canAddLine.value) return null
    const line = target ?? createLineItem()
    if (!lineFitsLimits(line.quantityMilli, item.unitPriceMinor)) return null
    change((draft) => {
      const patch = itemAsLinePatch(item)
      const existing = draft.items.find((candidate) => candidate.id === line.id)
      if (existing) Object.assign(existing, patch)
      else draft.items.push({ ...line, ...patch })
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
   * Moves a line to `toIndex` among the lines, by drag or keyboard (PLAN.md §4.3).
   * Returns false when the line is not there, the place is out of range, or it is
   * already in that place, so nothing is saved for a drop where it started.
   */
  function moveLine(id: string, toIndex: number): boolean {
    const from = invoice.value.items.findIndex((item) => item.id === id)
    const last = invoice.value.items.length - 1
    if (from === -1 || !Number.isInteger(toIndex) || toIndex < 0 || toIndex > last) return false
    if (from === toIndex) return false
    change((draft) => {
      const [line] = draft.items.splice(from, 1)
      if (line) draft.items.splice(toIndex, 0, line)
    })
    return true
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
    if (patch.amountMinor !== undefined && !withinLimit(patch.amountMinor, LIMITS.amountMinor)) {
      return false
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

  /** Where an image goes on the invoice: the seller's logo, or the signature. */
  function imageIdIn(slot: ImageSlot): string | null {
    return slot === 'signature'
      ? (invoice.value.signature?.assetId ?? null)
      : invoice.value.from.logoAssetId
  }

  /**
   * Points a slot at a stored image. A signature keeps the signer's name it has, or takes
   * `signerName` when it is new (an undo putting one back).
   */
  function attachImage(slot: ImageSlot, id: string, signerName = ''): void {
    const previous = imageIdIn(slot)
    change((draft) => {
      if (slot === 'signature') {
        draft.signature = { assetId: id, signerName: draft.signature?.signerName ?? signerName }
      } else {
        draft.from.logoAssetId = id
      }
    })
    imagesChangedAt = revision.value
    if (previous !== null && previous !== id) releaseIfUnused(previous)
  }

  async function storeImage(
    slot: ImageSlot,
    image: PreparedImage | HeldImage,
    signerName?: string,
  ): Promise<ImageSaveResult> {
    try {
      await assets.add(image, {
        persist: canPersist.value,
        attach: (id) => attachImage(slot, id, signerName),
      })
      return 'ok'
    } catch (error) {
      console.error('Storing the image failed', error)
      return isQuotaError(error) ? 'storageFull' : 'failed'
    }
  }

  /**
   * Takes an image out of its slot. It stays in memory for an undo and is deleted from
   * storage once the invoice without it is saved. Removing the signature removes the
   * signer's name with it.
   */
  function removeImage(slot: ImageSlot): RemovedImage | null {
    const id = imageIdIn(slot)
    if (id === null) return null
    const image = assets.hold(id)
    const signerName = invoice.value.signature?.signerName ?? ''
    change((draft) => {
      if (slot === 'signature') draft.signature = null
      else draft.from.logoAssetId = null
    })
    imagesChangedAt = revision.value
    releaseIfUnused(id)
    return image ? { slot, image, signerName } : null
  }

  /**
   * Adds the seller's logo, or replaces the one there is (PLAN.md §4.4); the client has
   * none. The old image is deleted from storage once the invoice without it is saved. If
   * the image cannot be stored, the invoice is left as it was.
   */
  function setLogo(image: PreparedImage): Promise<ImageSaveResult> {
    return storeImage('logo', image)
  }

  /** Removes the logo. Returns null when there is none to remove. */
  function removeLogo(): RemovedLogo | null {
    const removed = removeImage('logo')
    return removed && { image: removed.image }
  }

  /** Undoes removeLogo, storing the image again if it has been deleted meanwhile. */
  function restoreLogo(removed: RemovedLogo): Promise<ImageSaveResult> {
    return storeImage('logo', removed.image)
  }

  /**
   * Adds the signature, drawn or from a file, or replaces it, keeping the signer's name
   * (PLAN.md §4.10). Same rules as a logo.
   */
  function setSignature(image: PreparedImage): Promise<ImageSaveResult> {
    return storeImage('signature', image)
  }

  function removeSignature(): RemovedImage | null {
    return removeImage('signature')
  }

  /** Undoes removeSignature: the image and the signer's name. */
  function restoreSignature(removed: RemovedImage): Promise<ImageSaveResult> {
    return storeImage('signature', removed.image, removed.signerName)
  }

  /** The name under the signature line. Only a signature has one. */
  function setSignerName(signerName: string): void {
    if (!invoice.value.signature) return
    change((draft) => {
      if (draft.signature) draft.signature.signerName = signerName
    })
  }

  /** Swaps in another invoice, freeing the memory of images it does not show. */
  function replaceInvoice(next: Invoice): void {
    const before = referencedAssetIds(invoice.value)
    invoice.value = next
    revision.value++
    imagesChangedAt = revision.value
    for (const id of before) releaseIfUnused(id)
  }

  function snapshot(): Invoice {
    return structuredClone(toRaw(invoice.value))
  }

  /**
   * Saves the open invoice before another takes its place, since it is kept (PLAN.md
   * §4.14). False when it could not be saved: nothing should replace it then, or what was
   * typed last would be lost.
   */
  async function saveFirst(): Promise<boolean> {
    await save()
    return !canPersist.value || !hasUnsavedChanges.value
  }

  /**
   * Puts another invoice in place of this one, keeping this one and its images in memory
   * for undoNewInvoice.
   */
  function swapIn(next: Invoice): ReplacedInvoice {
    const previous = snapshot()
    const images = referencedAssetIds(previous).flatMap((id) => assets.hold(id) ?? [])
    replaceInvoice(next)
    return { invoice: previous, images, startedIds: [next.id] }
  }

  /**
   * New (PLAN.md §4.8): starts the next invoice under `number`, keeping the business
   * details, the client's, both or neither. The open invoice is saved first and stays in
   * the list. Resolves null when it could not be saved.
   */
  async function startNewInvoice(
    choice: NewInvoiceChoice,
    number: string,
  ): Promise<ReplacedInvoice | null> {
    if (!(await saveFirst())) return null
    return swapIn(createNextInvoice(snapshot(), { ...choice, number }))
  }

  /** Load example (PLAN.md §4.10): a finished sample as a new invoice, undone like New. */
  async function loadExample(number: string): Promise<ReplacedInvoice | null> {
    if (!(await saveFirst())) return null
    return swapIn(createExampleInvoice({ number }))
  }

  /** Reads a stored invoice, or null when it is missing or cannot be read. */
  async function readStored(id: string): Promise<Invoice | null> {
    try {
      const stored = await invoiceRepository.get(id)
      if (stored.status !== 'found') return null
      dropClientLogo(stored.invoice)
      return stored.invoice
    } catch (error) {
      console.error('Reading a stored invoice failed', error)
      return null
    }
  }

  /**
   * Shows a stored invoice in place of this one, with its images, and makes it the one the
   * app opens to. Nothing is saved, unless reading it repaired it. Other tabs follow.
   */
  async function showStored(id: string): Promise<boolean> {
    const next = await readStored(id)
    if (!next) return false
    const repaired = await loadImages(next)
    replaceInvoice(next)
    savedRevision.value = repaired ? revision.value - 1 : revision.value
    try {
      await setCurrentInvoice(id)
      tabChannel().announceSaved(id)
    } catch (error) {
      console.error('Storing which invoice is open failed', error)
    }
    return true
  }

  /** Opens an invoice from the list (PLAN.md §4.14), saving the open one first. */
  async function openInvoice(id: string): Promise<'ok' | SwitchProblem> {
    if (id === invoice.value.id) return 'ok'
    if (!(await saveFirst())) return 'notSaved'
    return (await showStored(id)) ? 'ok' : 'unreadable'
  }

  /**
   * Duplicate (PLAN.md §4.14): a copy of an invoice, under `number` and dated today, opened
   * in place of this one, which is saved first. Undone like New.
   */
  async function duplicateInvoice(
    id: string,
    number: string,
  ): Promise<ReplacedInvoice | SwitchProblem> {
    if (!(await saveFirst())) return 'notSaved'
    const source = id === invoice.value.id ? snapshot() : await readStored(id)
    if (!source) return 'unreadable'
    const copy = createDuplicateInvoice(source, { number })
    // The copy shares the original's images: shown before the copy is.
    await loadImages(copy)
    return swapIn(copy)
  }

  /**
   * Deletes an invoice from the list (PLAN.md §4.14). The open one is replaced by
   * `instead.openId`, or, when there is no other, by a blank invoice numbered
   * `instead.number` that keeps the business details. Resolves with what restoreInvoice
   * needs, or null when there was nothing to delete.
   */
  async function deleteInvoice(
    id: string,
    instead: { openId: string | null; number: string },
  ): Promise<DeletedInvoice | null> {
    if (id !== invoice.value.id) {
      if (!canPersist.value) return null
      const stored = await readStored(id)
      if (!stored) return null
      const images = await assets.read(referencedAssetIds(stored))
      await deleteUnlessCurrent(id)
      return { invoice: stored, images, wasOpen: false, startedId: null }
    }

    if (inFlight) await inFlight
    const deleted = snapshot()
    const images = referencedAssetIds(deleted).flatMap((imageId) => assets.hold(imageId) ?? [])
    let startedId: string | null = null
    const opened = canPersist.value && instead.openId !== null && (await showStored(instead.openId))
    if (!opened) {
      const blank = createNextInvoice(deleted, {
        keepDetails: true,
        keepClient: false,
        number: instead.number,
      })
      replaceInvoice(blank)
      startedId = blank.id
      // Saved first: the deleted invoice is still the one the app opens to until then.
      await save()
    }
    if (canPersist.value) await deleteUnlessCurrent(id)
    return { invoice: deleted, images, wasOpen: true, startedId }
  }

  /**
   * Undoes deleteInvoice: the invoice is stored again with its images and, if it was open,
   * opened again, deleting the blank one started in its place. Resolves 'ok', or why an
   * image could not be stored again; the invoice is restored either way.
   */
  async function restoreInvoice(deleted: DeletedInvoice): Promise<ImageSaveResult> {
    let result: ImageSaveResult = 'ok'
    if (canPersist.value) {
      try {
        await invoiceRepository.put(deleted.invoice)
        await assets.restore(deleted.images, { persist: true, show: false })
      } catch (error) {
        console.error('Storing the deleted invoice again failed', error)
        result = isQuotaError(error) ? 'storageFull' : 'failed'
      }
    }
    if (!deleted.wasOpen) return result
    if (canPersist.value && result === 'ok') {
      if (await saveFirst()) await showStored(deleted.invoice.id)
    } else {
      void assets.restore(deleted.images, { persist: false })
      replaceInvoice(structuredClone(deleted.invoice))
    }
    if (deleted.startedId !== null && canPersist.value) {
      void sweepImages(() => deleteUnlessCurrent(deleted.startedId ?? ''))
    }
    return result
  }

  /** The backup file of every invoice and its images, and the saved lists (PLAN.md §5.3). */
  async function backupFile(extras: BackupExtras = {}): Promise<BackupFile> {
    const current = snapshot()
    const invoices = (extras.invoices ?? []).filter((other) => other.id !== current.id)
    const ids = new Set([current, ...invoices].flatMap(referencedAssetIds))
    const held = await assets.read([...ids])
    const images = await Promise.all(
      held.map(async (image) => ({
        id: image.id,
        mime: image.mime,
        bytes: new Uint8Array(await image.blob.arrayBuffer()),
      })),
    )
    return buildBackup(current, images, { ...extras, invoices })
  }

  /**
   * Import backup (PLAN.md §4.10, §4.14): invoices read from a backup file, already checked,
   * that are not stored here yet, with their images. They are all stored, and the first is
   * opened in place of this one, which is saved first. Undone like New, which deletes them
   * all again. Resolves null when the open invoice could not be saved; otherwise with what
   * undoNewInvoice needs, and 'ok' or why something could not be stored.
   */
  async function importInvoices(
    added: readonly Invoice[],
    images: readonly HeldImage[],
  ): Promise<{ replaced: ReplacedInvoice; result: ImageSaveResult } | null> {
    const [first, ...rest] = added
    if (!first || !(await saveFirst())) return null
    const shown = new Set(referencedAssetIds(first))
    let result: ImageSaveResult = 'ok'
    // As in undoNewInvoice: in memory before the sheet asks for them, stored after.
    const restoring = assets.restore(
      images.filter((image) => shown.has(image.id)),
      { persist: canPersist.value },
    )
    const replaced = swapIn(first)
    replaced.startedIds = added.map((each) => each.id)
    try {
      await restoring
      if (canPersist.value) {
        // The records first, so a sweep in between never takes their images for unused.
        for (const other of rest) await invoiceRepository.put(other)
        await assets.restore(
          images.filter((image) => !shown.has(image.id)),
          { persist: true, show: false },
        )
      }
    } catch (error) {
      console.error('Storing the imported invoices failed', error)
      result = isQuotaError(error) ? 'storageFull' : 'failed'
    }
    if (canPersist.value) await save()
    return { replaced, result }
  }

  /**
   * Undoes New, Duplicate, Load example or an import: puts the previous invoice back
   * exactly as it was, with its images, and deletes what they started along with any
   * image only those used. Resolves 'ok', or why an image could not be stored again; the
   * invoice is restored either way.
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
      void sweepImages(async () => {
        for (const id of replaced.startedIds) await deleteUnlessCurrent(id)
      })
    }
    return result
  }

  return {
    invoice,
    totals,
    canAddLine,
    canAddPayment,
    canAddExtraCharge,
    canMarkUnpaid,
    loadState,
    storageIssue,
    revision,
    saveError,
    ready,
    canPersist,
    hasUnsavedChanges,
    saveState,
    stale,
    load,
    save,
    refresh,
    updateDetails,
    updateParty,
    fillClient,
    setIssueDate,
    setPaymentTerms,
    setDueDate,
    setCurrency,
    setPageSize,
    setExchangeRate,
    setServiceChargeOn,
    updateServiceCharge,
    setDiscountKind,
    setDiscountValue,
    addExtraCharge,
    updateExtraCharge,
    removeExtraCharge,
    restoreExtraCharge,
    setTemplate,
    setAccent,
    addPayment,
    updatePayment,
    removePayment,
    restorePayments,
    markAsPaid,
    markAsUnpaid,
    setGst,
    setGstRate,
    addLine,
    addSavedItem,
    updateLine,
    duplicateLine,
    moveLine,
    removeLine,
    restoreLine,
    setLogo,
    removeLogo,
    restoreLogo,
    setSignature,
    removeSignature,
    restoreSignature,
    setSignerName,
    startNewInvoice,
    loadExample,
    openInvoice,
    duplicateInvoice,
    deleteInvoice,
    restoreInvoice,
    backupFile,
    importInvoices,
    undoNewInvoice,
  }
})
