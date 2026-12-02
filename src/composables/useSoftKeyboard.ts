import { computed, onScopeDispose, ref, type ComputedRef } from 'vue'
import { useMediaQuery } from './useMediaQuery'

// Input types that bring up the on-screen keyboard. Date pickers and selects do not.
const KEYBOARD_INPUT_TYPES = new Set(['text', 'email', 'tel', 'number', 'search', 'url'])

/**
 * How far the window must shrink to count as the keyboard. More than the browser's
 * address bar sliding away, less than any phone keyboard.
 */
const KEYBOARD_MIN_HEIGHT_PX = 120

function bringsUpKeyboard(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) return !target.readOnly
  return (
    target instanceof HTMLInputElement && KEYBOARD_INPUT_TYPES.has(target.type) && !target.readOnly
  )
}

/**
 * True while the on-screen keyboard is up: a text field has focus on a touch screen and
 * the window has shrunk (the page's viewport is set to `interactive-widget=
 * resizes-content`, so the keyboard resizes it). Focus alone is not enough: on Android,
 * Back closes the keyboard but leaves focus in the field.
 *
 * The bottom action bar hides then, so it never sits between the keyboard and the
 * field being typed in.
 */
export function useSoftKeyboardOpen(): ComputedRef<boolean> {
  const touch = useMediaQuery('(pointer: coarse)')
  const typing = ref(bringsUpKeyboard(document.activeElement))
  const shrunk = ref(false)

  const onFocusIn = (event: FocusEvent) => {
    typing.value = bringsUpKeyboard(event.target)
  }
  // relatedTarget is where focus is going, so moving between fields never flickers.
  const onFocusOut = (event: FocusEvent) => {
    typing.value = bringsUpKeyboard(event.relatedTarget)
  }

  // The tallest the window has been at this width; turning the phone starts again.
  let full = { width: window.innerWidth, height: window.innerHeight }
  const onResize = () => {
    const { innerWidth: width, innerHeight: height } = window
    if (width !== full.width) full = { width, height }
    else full.height = Math.max(full.height, height)
    shrunk.value = full.height - height > KEYBOARD_MIN_HEIGHT_PX
  }

  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('focusout', onFocusOut)
  window.addEventListener('resize', onResize)
  onScopeDispose(() => {
    document.removeEventListener('focusin', onFocusIn)
    document.removeEventListener('focusout', onFocusOut)
    window.removeEventListener('resize', onResize)
  })

  return computed(() => touch.value && typing.value && shrunk.value)
}

/**
 * Keeps the focused field in sight when the on-screen keyboard shrinks the page. Chrome
 * usually does this itself; this makes sure of it in every browser. Call once, from the
 * app root.
 */
export function useKeepFieldAboveKeyboard(): void {
  let lastHeight = window.innerHeight
  const onResize = () => {
    const shrank = window.innerHeight < lastHeight
    lastHeight = window.innerHeight
    const field = document.activeElement
    if (!shrank || !bringsUpKeyboard(field) || !(field instanceof HTMLElement)) return
    // After the browser has finished laying out the smaller page.
    requestAnimationFrame(() => field.scrollIntoView({ block: 'nearest' }))
  }
  window.addEventListener('resize', onResize)
  onScopeDispose(() => window.removeEventListener('resize', onResize))
}
