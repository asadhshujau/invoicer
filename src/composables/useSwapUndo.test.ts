import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useInvoiceStore } from '@/stores/invoice'
import { NEW_INVOICE_UNDO_MS, useUiStore } from '@/stores/ui'
import { useSwapUndo } from './useSwapUndo'

// The undo after New, Duplicate, Import backup and Load example: the previous invoice
// comes back, and if its images cannot be stored again the person is told, not left to
// find them missing next time. An invoice that could not be saved first is reported.

beforeEach(() => {
  setActivePinia(createPinia())
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function started() {
  const store = useInvoiceStore()
  const ui = useUiStore()
  await store.load()
  store.updateDetails({ notes: 'Previous invoice' })
  const replaced = await store.startNewInvoice({ keepDetails: true, keepClient: false }, 'INV-0002')
  if (!replaced) throw new Error('Not started')
  useSwapUndo().offerSwapUndo('New invoice started', replaced)
  return { store, ui }
}

describe('useSwapUndo', () => {
  it('offers the undo for longer, and it brings the previous invoice back', async () => {
    const { store, ui } = await started()
    const offer = ui.toast ?? expect.fail('no undo offered')
    expect(offer.durationMs).toBe(NEW_INVOICE_UNDO_MS)
    ui.undo(offer)
    await vi.waitFor(() => expect(store.invoice.notes).toBe('Previous invoice'))
    expect(ui.backupDialog).toBeNull()
  })

  it.each([
    ['storageFull', /low on storage/],
    ['failed', /couldn’t be saved/],
  ] as const)('says so when the images could not be stored again (%s)', async (result, text) => {
    const { store, ui } = await started()
    vi.spyOn(store, 'undoNewInvoice').mockResolvedValue(result)
    ui.undo(ui.toast ?? expect.fail('no undo offered'))
    await vi.waitFor(() => expect(ui.backupDialog?.kind).toBe('problem'))
    const dialog = ui.backupDialog
    expect(dialog?.kind === 'problem' && dialog.message).toMatch(text)
  })

  it('says plainly when the open invoice could not be saved first', () => {
    const ui = useUiStore()
    useSwapUndo().showNotSaved('a new invoice wasn’t started')
    const dialog = ui.backupDialog
    expect(dialog?.kind === 'problem' && dialog.message).toMatch(
      /couldn’t be saved, so a new invoice wasn’t started\. Free up some space/,
    )
  })
})
