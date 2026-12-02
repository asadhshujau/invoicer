import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, type EffectScope } from 'vue'
import { useInvoiceStore } from '@/stores/invoice'
import { AUTOSAVE_DELAY_MS, useAutosave } from './useAutosave'

let scope: EffectScope
let save: ReturnType<typeof vi.fn<() => Promise<void>>>

/** A change made the way components make them, through a store action. */
async function edit(notes: string) {
  useInvoiceStore().updateDetails({ notes })
  await nextTick()
}

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  // The store's own save is tested against IndexedDB; here only the timing matters.
  save = vi.fn(() => Promise.resolve())
  useInvoiceStore().save = save
  scope = effectScope()
  scope.run(() => useAutosave())
})

afterEach(() => {
  scope.stop()
  setVisibility('visible')
  vi.useRealTimers()
})

describe('useAutosave', () => {
  it('saves once edits pause', async () => {
    await edit('a')
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 1)
    expect(save).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('waits for a pause while typing continues', async () => {
    for (const notes of ['T', 'Th', 'Tha', 'Than', 'Thank']) {
      await edit(notes)
      vi.advanceTimersByTime(AUTOSAVE_DELAY_MS / 2)
    }
    expect(save).not.toHaveBeenCalled()
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('saves straight away when the tab is hidden', async () => {
    await edit('a')
    setVisibility('hidden')
    expect(save).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('saves straight away when the page is closed', async () => {
    await edit('a')
    window.dispatchEvent(new Event('pagehide'))
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('does nothing when nothing changed', () => {
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS * 10)
    expect(save).not.toHaveBeenCalled()
  })

  it('stops listening when its scope ends', async () => {
    await edit('a')
    scope.stop()
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS)
    window.dispatchEvent(new Event('pagehide'))
    await edit('b')
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS)
    expect(save).not.toHaveBeenCalled()
  })
})
