import { afterEach, describe, expect, it, vi } from 'vitest'
import { readThemePreference, writeThemePreference } from './prefs'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('theme preference', () => {
  it('follows the system until a theme is chosen, and keeps the choice', () => {
    expect(readThemePreference()).toBe('system')
    expect(writeThemePreference('dark')).toBe(true)
    expect(readThemePreference()).toBe('dark')
    writeThemePreference('system')
    expect(localStorage.getItem('invoicer:theme')).toBeNull()
    expect(readThemePreference()).toBe('system')
  })

  it('ignores a stored value it does not know', () => {
    localStorage.setItem('invoicer:theme', 'sepia')
    expect(readThemePreference()).toBe('system')
  })

  it('falls back to the system when storage cannot be used', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    expect(readThemePreference()).toBe('system')
    expect(writeThemePreference('light')).toBe(false)
  })
})
