/**
 * The quiet buttons on the sheet for its images (logo, signature): text and an icon in
 * the sheet's muted ink, never exported. 44 px tall on touch screens.
 */
export const sheetButtonClass = [
  'inline-flex min-h-touch items-center gap-1.5 rounded-control px-2 font-sans text-sm text-ink-muted transition-colors pointer-fine:min-h-8',
  'outline-none hover:bg-sheet-field hover:text-ink focus-visible:ring-2 focus-visible:ring-sheet-focus',
  'disabled:cursor-wait disabled:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0',
].join(' ')

/** The button that adds an image to an empty slot: a dashed outline marks the place. */
export const sheetAddButtonClass = 'border border-dashed border-sheet-hover px-3'
