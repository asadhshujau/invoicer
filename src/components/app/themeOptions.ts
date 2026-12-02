import { Monitor, Moon, Sun } from '@lucide/vue'
import type { ThemePreference } from '@/stores/ui'

/** The theme choices, in the order menus show them. */
export const THEME_OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'Match system', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

export function isThemePreference(value: unknown): value is ThemePreference {
  return THEME_OPTIONS.some((option) => option.value === value)
}

/** Shared by the menus that list the themes. */
export const menuItemClass =
  'flex min-h-touch cursor-default items-center gap-3 rounded-[0.5rem] px-3 text-sm outline-none select-none pointer-fine:min-h-9 data-[disabled]:opacity-50 data-[highlighted]:bg-surface-muted [&_svg]:size-4'
