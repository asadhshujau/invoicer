import { inject, provide, type InjectionKey } from 'vue'

/**
 * Which rendering of the sheet a component is in (PLAN.md §5.5). The editing view shows
 * fields and controls; the paged view, which feeds Preview, the PDF file and print, shows
 * the same content as plain text, with no controls, placeholders or empty fields.
 */
export type SheetMode = 'edit' | 'paged'

const SHEET_MODE: InjectionKey<SheetMode> = Symbol('sheet-mode')

export function provideSheetMode(mode: SheetMode): void {
  provide(SHEET_MODE, mode)
}

/** True inside the paged view. Outside any sheet, the editing view is assumed. */
export function useIsPaged(): boolean {
  return inject(SHEET_MODE, 'edit') === 'paged'
}
