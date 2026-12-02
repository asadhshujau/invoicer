import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { createBlankInvoice, createLineItem } from '@/domain/defaults'
import type { Invoice, LineItem, Party } from '@/domain/invoice'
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

  /** Adds an empty line after `afterId`, or at the end. Returns its id. */
  function addLine(afterId?: string): string {
    const line = createLineItem()
    change((draft) => {
      const index = afterId ? draft.items.findIndex((item) => item.id === afterId) : -1
      draft.items.splice(index === -1 ? draft.items.length : index + 1, 0, line)
    })
    return line.id
  }

  function updateLine(id: string, patch: LinePatch): void {
    if (!findLine(id)) return
    change(() => {
      const line = findLine(id)
      if (line) Object.assign(line, patch)
    })
  }

  return {
    invoice,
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
    addLine,
    updateLine,
  }
})
