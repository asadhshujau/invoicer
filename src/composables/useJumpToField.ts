import { nextTick } from 'vue'
import type { ChecklistField } from '@/domain/checklist'
import { useUiStore } from '@/stores/ui'

const FOCUSABLE = 'input, textarea, select'

/**
 * Focuses a field of the sheet being edited, marked with `data-checklist`, and scrolls it
 * to the middle of the screen. Returns false when it is not there.
 */
export function focusSheetField(field: ChecklistField): boolean {
  const marked = document.querySelector<HTMLElement>(
    `[data-sheet="edit"] [data-checklist="${field}"]`,
  )
  const target = marked?.matches(FOCUSABLE) ? marked : marked?.querySelector<HTMLElement>(FOCUSABLE)
  if (!target) return false
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
  return true
}

/**
 * Focuses a line's field once the sheet has rendered it: its description, after the line
 * is added, duplicated or put back. Resolves false when the line is not on the sheet.
 */
export async function focusLine(id: string, field = 'description'): Promise<boolean> {
  await nextTick()
  const target = document.querySelector<HTMLElement>(
    `[data-sheet="edit"] [data-line-id="${CSS.escape(id)}"] [data-field="${field}"]`,
  )
  target?.focus()
  return target !== null
}

/**
 * Takes the person from the settings to a field on the sheet (the GST checklist). On a
 * phone the settings sheet closes first and the field is focused as it does, instead of
 * the Settings button it would otherwise return focus to (see App.vue).
 */
export function useJumpToField() {
  const ui = useUiStore()

  function jump(field: ChecklistField): void {
    ui.view = 'edit'
    if (ui.settingsSheetOpen) {
      ui.fieldToFocus = field
      ui.settingsSheetOpen = false
    } else {
      void nextTick(() => focusSheetField(field))
    }
  }

  return { jump }
}
