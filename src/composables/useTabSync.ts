import { onScopeDispose, watch } from 'vue'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'

/**
 * Two tabs open on the invoice (PLAN.md §4.11). When another tab saves, this one is out
 * of date; it loads the latest as soon as it is in use again (shown, or focused), before
 * anything can be typed into it, and says so. A tab already in use when told catches up
 * at once: that happens when the tab left behind saves just after the switch. Call once,
 * in the root.
 */
export function useTabSync(): void {
  const store = useInvoiceStore()
  const ui = useUiStore()

  function inUse(): boolean {
    return document.visibilityState === 'visible' && document.hasFocus()
  }

  async function catchUp(): Promise<void> {
    if (!store.stale || !inUse()) return
    if (await store.refresh()) ui.notify('Updated with changes made in another tab')
  }

  const stop = watch(
    () => store.stale,
    () => void catchUp(),
  )
  const onActive = () => void catchUp()
  document.addEventListener('visibilitychange', onActive)
  window.addEventListener('focus', onActive)

  onScopeDispose(() => {
    stop()
    document.removeEventListener('visibilitychange', onActive)
    window.removeEventListener('focus', onActive)
  })
}
