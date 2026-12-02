/**
 * Preferences kept in localStorage (PLAN.md D1): only the theme, because it is needed
 * before anything else has loaded. Reading never throws: storage that cannot be used
 * (some private modes) gives the default.
 */

export type ThemePreference = 'system' | 'light' | 'dark'

const THEME_KEY = 'invoicer:theme'

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark'
}

export function readThemePreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_KEY)
    return isThemePreference(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

/** Returns false when it could not be stored; the choice then lasts for this visit. */
export function writeThemePreference(theme: ThemePreference): boolean {
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, theme)
    return true
  } catch {
    return false
  }
}
