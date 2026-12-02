/**
 * The look of every editable field on the sheet (PLAN.md §4.3): finished text with a
 * subtle outline on hover and a clear focus ring. The negative margin lets the outline
 * sit outside the text, so a field lines up with plain text around it.
 *
 * Every field is at least 24 px tall, the smallest target WCAG 2.2 allows, which the
 * sheet's small type would otherwise fall just short of. On touch screens a field is at
 * least 44 px tall, and its text at least 16 px: the sheet's base size is 16 px on touch
 * screens (see ClassicTemplate), and a field set in smaller type adds
 * `touch-edit:text-base` itself.
 */
const shared = [
  '-mx-[0.3em] w-[calc(100%+0.6em)] min-w-0 rounded-[0.25em] px-[0.3em] py-[0.1em]',
  'bg-transparent outline-none',
  'hover:ring-1 hover:ring-sheet-hover',
  'min-h-6 touch-edit:min-h-touch',
].join(' ')

/** For an <input> or <textarea>. */
export const fieldClass = [
  shared,
  'block placeholder:text-ink-placeholder',
  'focus:ring-2 focus:ring-sheet-focus',
  'aria-invalid:ring-2 aria-invalid:ring-sheet-danger',
].join(' ')

/**
 * For the plain-text twin of a field in the paged view: the same box as the field, so
 * the page looks like the sheet that was edited. Long words wrap instead of overflowing.
 */
export const plainClass = 'block min-w-0 py-[0.1em] [overflow-wrap:anywhere]'

/** For a wrapper around a control that is styled from outside (date, select). */
export const fieldWrapperClass = [
  shared,
  'relative flex items-center focus-within:ring-2 focus-within:ring-sheet-focus',
].join(' ')
