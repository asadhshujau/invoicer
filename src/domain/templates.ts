import type { TemplateName } from './invoice'

/**
 * The sheet's templates (PLAN.md §4.10): three arrangements of the same blocks, so every
 * field works in each and switching loses nothing.
 */
export const TEMPLATES: Record<TemplateName, { label: string; description: string }> = {
  classic: { label: 'Classic', description: 'Serif type, rules in your colour' },
  modern: { label: 'Modern', description: 'Clean type, bands of your colour' },
  minimal: { label: 'Minimal', description: 'Quiet, with your colour on the total' },
}

export const TEMPLATE_NAMES = Object.keys(TEMPLATES) as TemplateName[]
