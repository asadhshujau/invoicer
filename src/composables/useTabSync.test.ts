import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import { useTabSync } from './useTabSync'

// When an out-of-date tab catches up (PLAN.md §4.11): only once it is in use, shown and
// focused, so a tab in the background never changes under nobody.

let visibility: DocumentVisibilityState = 'visible'
let focused = true

function setUp() {
  setActivePinia(createPinia())
  const store = useInvoiceStore()
  const ui = useUiStore()
  const refresh = vi.spyOn(store, 'refresh').mockResolvedValue(true)
  const scope = effectScope()
  scope.run(() => useTabSync())
  return { store, ui, refresh, scope }
}

function become(
  state: DocumentVisibilityState,
  hasFocus: boolean,
  event: 'visibilitychange' | 'focus',
) {
  visibility = state
  focused = hasFocus
  if (event === 'focus') window.dispatchEvent(new Event('focus'))
  else document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  visibility = 'visible'
  focused = true
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  vi.spyOn(document, 'hasFocus').mockImplementation(() => focused)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useTabSync', () => {
  it('waits while the tab is hidden, and catches up when it is shown and focused', async () => {
    const { store, ui, refresh, scope } = setUp()
    become('hidden', false, 'visibilitychange')
    store.stale = true
    await nextTick()
    expect(refresh).not.toHaveBeenCalled()

    become('visible', false, 'visibilitychange')
    expect(refresh).not.toHaveBeenCalled()
    become('visible', true, 'focus')
    expect(refresh).toHaveBeenCalledOnce()
    await vi.waitFor(() =>
      expect(ui.toast?.message).toBe('Updated with changes made in another tab'),
    )
    expect(ui.toast?.undo).toBeNull()
    scope.stop()
  })

  it('catches up at once when told while in use', async () => {
    const { store, refresh, scope } = setUp()
    store.stale = true
    await nextTick()
    expect(refresh).toHaveBeenCalledOnce()
    scope.stop()
  })

  it('does nothing on focus when nothing has changed elsewhere', () => {
    const { refresh, scope } = setUp()
    become('visible', true, 'focus')
    expect(refresh).not.toHaveBeenCalled()
    scope.stop()
  })

  it('says nothing when catching up changed nothing', async () => {
    const { store, ui, refresh, scope } = setUp()
    refresh.mockResolvedValue(false)
    store.stale = true
    await nextTick()
    await Promise.resolve()
    expect(refresh).toHaveBeenCalledOnce()
    expect(ui.toast).toBeNull()
    scope.stop()
  })

  it('stops listening when its scope ends', () => {
    const { store, refresh, scope } = setUp()
    scope.stop()
    store.stale = true
    become('visible', true, 'focus')
    expect(refresh).not.toHaveBeenCalled()
  })
})
