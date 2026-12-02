/**
 * Text inputs in the app chrome (the settings), as opposed to fields on the sheet. Text
 * is 16 px so phones do not zoom into the field; 44 px tall on touch screens.
 */
export const inputClass = [
  'h-touch min-w-0 rounded-control border border-border-strong bg-surface px-3 text-base text-fg',
  'placeholder:text-fg-muted outline-none focus:ring-2 focus:ring-focus aria-invalid:border-danger',
  'pointer-fine:h-9',
].join(' ')

/** A settings section's heading and its quiet explanation. */
export const sectionHeadingClass = 'mb-2 text-sm font-semibold'
export const hintClass = 'mt-2 text-sm text-fg-muted'

/** An item in a dropdown menu: 44 px tall on touch screens. */
export const menuItemClass =
  'flex min-h-touch cursor-default items-center gap-3 rounded-[0.5rem] px-3 text-sm outline-none select-none pointer-fine:min-h-9 data-[disabled]:opacity-50 data-[highlighted]:bg-surface-muted [&_svg]:size-4'

/** A menu item's keyboard shortcut, at its end. Only where there is likely a keyboard. */
export const menuKbdClass =
  'ml-auto hidden pl-6 font-sans text-xs text-fg-muted pointer-fine:inline'
