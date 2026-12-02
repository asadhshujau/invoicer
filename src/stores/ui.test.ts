import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeStorageUnavailable, simulateReload, useFreshDatabase } from '@/storage/test-utils'
import { NEW_INVOICE_UNDO_MS, UNDO_DURATION_MS, useUiStore } from './ui'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('undo offers', () => {
  it('runs the undo and closes the toast', () => {
    const ui = useUiStore()
    const undo = vi.fn()
    ui.offerUndo('Line deleted', undo)
    const offer = ui.toast ?? expect.fail('no toast')
    ui.undo(offer)
    expect(undo).toHaveBeenCalledOnce()
    expect(ui.toast).toBeNull()
  })

  it('still undoes when the toast closed just before the click arrived', () => {
    const ui = useUiStore()
    const undo = vi.fn()
    ui.offerUndo('Line deleted', undo)
    const offer = ui.toast ?? expect.fail('no toast')
    ui.dismissToast(offer.id)
    ui.undo(offer)
    expect(undo).toHaveBeenCalledOnce()
  })

  it('undoes once, however often it is asked', () => {
    const ui = useUiStore()
    const undo = vi.fn()
    ui.offerUndo('Line deleted', undo)
    const offer = ui.toast ?? expect.fail('no toast')
    ui.undo(offer)
    ui.undo(offer)
    expect(undo).toHaveBeenCalledOnce()
  })

  it('replaces an older offer with a newer one, which the older cannot close', () => {
    const ui = useUiStore()
    ui.offerUndo('First', vi.fn())
    const first = ui.toast ?? expect.fail('no toast')
    ui.offerUndo('Second', vi.fn())
    expect(ui.toast?.message).toBe('Second')
    ui.dismissToast(first.id)
    expect(ui.toast?.message).toBe('Second')
  })
})

describe('when an undo offer ends', () => {
  it('tells the offer once it times out or is swiped away', () => {
    const ui = useUiStore()
    const onExpire = vi.fn()
    ui.offerUndo('New invoice started', vi.fn(), { onExpire })
    const offer = ui.toast ?? expect.fail('no toast')
    ui.dismissToast(offer.id)
    ui.dismissToast(offer.id)
    expect(onExpire).toHaveBeenCalledOnce()
  })

  it('tells the offer when a newer one replaces it', () => {
    const ui = useUiStore()
    const onExpire = vi.fn()
    ui.offerUndo('New invoice started', vi.fn(), { onExpire })
    ui.offerUndo('Line deleted', vi.fn())
    expect(onExpire).toHaveBeenCalledOnce()
  })

  it('does not tell an offer that was taken', () => {
    const ui = useUiStore()
    const onExpire = vi.fn()
    ui.offerUndo('New invoice started', vi.fn(), { onExpire })
    const offer = ui.toast ?? expect.fail('no toast')
    ui.undo(offer)
    ui.offerUndo('Line deleted', vi.fn())
    ui.dismissToast(offer.id)
    expect(onExpire).not.toHaveBeenCalled()
  })

  it('stays on offer for the usual time unless told otherwise', () => {
    const ui = useUiStore()
    ui.offerUndo('Line deleted', vi.fn())
    expect(ui.toast?.durationMs).toBe(UNDO_DURATION_MS)
    ui.offerUndo('New invoice started', vi.fn(), { durationMs: NEW_INVOICE_UNDO_MS })
    expect(ui.toast?.durationMs).toBe(10_000)
  })
})

describe('the print hint', () => {
  it('is not seen at first, and is remembered once seen', async () => {
    await useFreshDatabase()
    const ui = useUiStore()
    await ui.loadPrintHint()
    expect(ui.printHintSeen).toBe(false)
    await ui.markPrintHintSeen()

    await simulateReload()
    setActivePinia(createPinia())
    const reloaded = useUiStore()
    await reloaded.loadPrintHint()
    expect(reloaded.printHintSeen).toBe(true)
  })

  it('counts as not seen, without an error, when storage cannot be used', async () => {
    await useFreshDatabase()
    await makeStorageUnavailable()
    const ui = useUiStore()
    await expect(ui.loadPrintHint()).resolves.toBeUndefined()
    expect(ui.printHintSeen).toBe(false)
    await expect(ui.markPrintHintSeen()).resolves.toBeUndefined()
    expect(ui.printHintSeen).toBe(true)
  })
})
