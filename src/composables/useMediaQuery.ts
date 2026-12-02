import { onScopeDispose, readonly, ref, type Ref } from 'vue'

/** Tracks a CSS media query. False where matchMedia does not exist (tests, old browsers). */
export function useMediaQuery(query: string): Readonly<Ref<boolean>> {
  const list = typeof window.matchMedia === 'function' ? window.matchMedia(query) : null
  const matches = ref(list?.matches ?? false)
  const onChange = (event: MediaQueryListEvent) => {
    matches.value = event.matches
  }
  list?.addEventListener('change', onChange)
  onScopeDispose(() => list?.removeEventListener('change', onChange))
  return readonly(matches)
}

/** The computer layout: toolbar and settings side panel. Matches Tailwind's `lg`. */
export const DESKTOP_QUERY = '(min-width: 64rem)'

export function useIsDesktop(): Readonly<Ref<boolean>> {
  return useMediaQuery(DESKTOP_QUERY)
}
