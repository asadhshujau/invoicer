import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeStorageUnavailable, simulateReload, useFreshDatabase } from '@/storage/test-utils'
import { useUiStore } from './ui'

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
