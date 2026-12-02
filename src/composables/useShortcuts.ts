import { onScopeDispose } from 'vue'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import { useExport } from './useExport'
import type { Pagination } from './usePagination'
import { focusLine } from './useJumpToField'

/**
 * Keyboard shortcuts (PLAN.md §4.10), for a computer. Ctrl on Windows, Linux and
 * ChromeOS is ⌘ on a Mac. Deleting a line takes Shift as well, because Ctrl/⌘+Backspace
 * already deletes text in a field.
 */

export type ShortcutAction = 'export' | 'addLine' | 'moveLineUp' | 'moveLineDown' | 'deleteLine'

/** In the order the shortcuts dialog lists them. */
export const SHORTCUTS: readonly { action: ShortcutAction; description: string }[] = [
  { action: 'export', description: 'Export PDF' },
  { action: 'addLine', description: 'Add a line (below the current one)' },
  { action: 'moveLineUp', description: 'Move the current line up' },
  { action: 'moveLineDown', description: 'Move the current line down' },
  { action: 'deleteLine', description: 'Delete the current line' },
]

/** Whether the keyboard is a Mac's, where ⌘ takes the place of Ctrl. */
export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform
  return /mac|iphone|ipad|ipod/i.test(platform)
}

/**
 * The keys of a shortcut, one entry per key, as printed on the keyboard: words on a PC,
 * the symbols a Mac's menus use (⌘ ⌥ ⇧ ⌫ ↩) on a Mac.
 */
export function shortcutKeys(action: ShortcutAction, apple = isApplePlatform()): string[] {
  const [mod, alt, shift, enter, backspace] = apple
    ? ['⌘', '⌥', '⇧', '↩', '⌫']
    : ['Ctrl', 'Alt', 'Shift', 'Enter', 'Backspace']
  switch (action) {
    case 'export':
      return [mod, 'P']
    case 'addLine':
      return [mod, enter]
    case 'moveLineUp':
      return [alt, '↑']
    case 'moveLineDown':
      return [alt, '↓']
    case 'deleteLine':
      return [mod, shift, backspace]
  }
}

/** A shortcut's keys as one label, for a menu: "Alt+↑", or "⌥↑" on a Mac. */
export function shortcutLabel(action: ShortcutAction, apple = isApplePlatform()): string {
  return shortcutKeys(action, apple).join(apple ? '' : '+')
}

/** The shortcut a key press makes, or null. Exact: an extra modifier is no match. */
export function shortcutFor(
  event: KeyboardEvent,
  apple = isApplePlatform(),
): ShortcutAction | null {
  if (event.isComposing) return null
  const mod = apple ? event.metaKey : event.ctrlKey
  const otherMod = apple ? event.ctrlKey : event.metaKey
  if (otherMod) return null
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key

  if (mod && !event.altKey) {
    if (key === 'p' && !event.shiftKey) return 'export'
    if (key === 'Enter' && !event.shiftKey) return 'addLine'
    if (key === 'Backspace' && event.shiftKey) return 'deleteLine'
    return null
  }
  if (event.altKey && !mod && !event.shiftKey) {
    if (key === 'ArrowUp') return 'moveLineUp'
    if (key === 'ArrowDown') return 'moveLineDown'
  }
  return null
}

/** Inside a dialog or menu, a shortcut for the sheet would act behind it. */
function inOverlay(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[role="dialog"], [role="menu"]') !== null
}

/**
 * The shortcuts that work anywhere: Export PDF, and Add line from outside the line items.
 * The line items handle their own first (ItemsTable), acting on the line that has focus.
 * Call once, in the root, with the pagination it provides.
 */
export function useShortcuts(pagination: Pagination): void {
  const store = useInvoiceStore()
  const ui = useUiStore()
  const { exportPdf } = useExport(pagination)

  function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || !store.ready) return
    const action = shortcutFor(event)
    if (action === 'export') {
      // The browser's own print would skip the one-time hint and the wait for the pages.
      event.preventDefault()
      exportPdf()
    } else if (action === 'addLine') {
      if (ui.view !== 'edit' || inOverlay(event.target)) return
      event.preventDefault()
      const id = store.addLine()
      if (id) void focusLine(id)
    }
  }

  window.addEventListener('keydown', onKeydown)
  onScopeDispose(() => window.removeEventListener('keydown', onKeydown))
}
