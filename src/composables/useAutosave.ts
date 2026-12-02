import { onScopeDispose, watch } from 'vue'
import { useInvoiceStore } from '@/stores/invoice'

/** Saves after a short pause in typing (PLAN.md §5.3). */
export const AUTOSAVE_DELAY_MS = 400

/**
 * Every change is saved once edits pause for AUTOSAVE_DELAY_MS, and straight away when
 * the tab is hidden or closed: on a phone, switching apps is often the last chance.
 * Call once, from the app root.
 */
export function useAutosave(delayMs: number = AUTOSAVE_DELAY_MS): { flush: () => Promise<void> } {
  const store = useInvoiceStore()
  let timer: ReturnType<typeof setTimeout> | undefined

  function flush(): Promise<void> {
    clearTimeout(timer)
    timer = undefined
    return store.save()
  }

  const stop = watch(
    () => store.revision,
    () => {
      clearTimeout(timer)
      timer = setTimeout(() => void flush(), delayMs)
    },
  )

  function onVisibilityChange(): void {
    if (document.visibilityState === 'hidden') void flush()
  }
  function onPageHide(): void {
    void flush()
  }

  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', onPageHide)

  onScopeDispose(() => {
    stop()
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', onPageHide)
  })

  return { flush }
}
