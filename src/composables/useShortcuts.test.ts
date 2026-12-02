import { describe, expect, it } from 'vitest'
import { shortcutFor, shortcutKeys, shortcutLabel } from './useShortcuts'

function key(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent('keydown', { key, ...init })
}

describe('shortcutFor', () => {
  it('uses Ctrl on a PC and ⌘ on a Mac', () => {
    expect(shortcutFor(key('p', { ctrlKey: true }), false)).toBe('export')
    expect(shortcutFor(key('p', { metaKey: true }), true)).toBe('export')
    expect(shortcutFor(key('p', { metaKey: true }), false)).toBeNull()
    expect(shortcutFor(key('p', { ctrlKey: true }), true)).toBeNull()
  })

  it('knows every shortcut', () => {
    expect(shortcutFor(key('P', { ctrlKey: true }), false)).toBe('export')
    expect(shortcutFor(key('Enter', { ctrlKey: true }), false)).toBe('addLine')
    expect(shortcutFor(key('ArrowUp', { altKey: true }), false)).toBe('moveLineUp')
    expect(shortcutFor(key('ArrowDown', { altKey: true }), true)).toBe('moveLineDown')
    expect(shortcutFor(key('Backspace', { ctrlKey: true, shiftKey: true }), false)).toBe(
      'deleteLine',
    )
  })

  it('leaves the keys that edit text alone', () => {
    // Ctrl+Backspace deletes a word; ⌘+Backspace on a Mac deletes to the line's start.
    expect(shortcutFor(key('Backspace', { ctrlKey: true }), false)).toBeNull()
    expect(shortcutFor(key('Backspace', { metaKey: true }), true)).toBeNull()
    expect(shortcutFor(key('Enter'), false)).toBeNull()
    expect(shortcutFor(key('ArrowUp'), false)).toBeNull()
    expect(shortcutFor(key('p'), false)).toBeNull()
  })

  it('needs the exact keys: an extra modifier is another shortcut', () => {
    expect(shortcutFor(key('p', { ctrlKey: true, shiftKey: true }), false)).toBeNull()
    expect(shortcutFor(key('p', { ctrlKey: true, altKey: true }), false)).toBeNull()
    expect(shortcutFor(key('ArrowUp', { altKey: true, shiftKey: true }), false)).toBeNull()
    expect(shortcutFor(key('ArrowUp', { altKey: true, ctrlKey: true }), false)).toBeNull()
    expect(shortcutFor(key('Enter', { ctrlKey: true, metaKey: true }), false)).toBeNull()
  })

  it('ignores keys that finish an input method composition', () => {
    expect(shortcutFor(key('Enter', { ctrlKey: true, isComposing: true }), false)).toBeNull()
  })
})

describe('shortcut labels', () => {
  it('spells the keys out on a PC and uses symbols on a Mac', () => {
    expect(shortcutKeys('deleteLine', false)).toEqual(['Ctrl', 'Shift', 'Backspace'])
    expect(shortcutKeys('deleteLine', true)).toEqual(['⌘', '⇧', '⌫'])
    expect(shortcutLabel('moveLineUp', false)).toBe('Alt+↑')
    expect(shortcutLabel('moveLineUp', true)).toBe('⌥↑')
    expect(shortcutLabel('addLine', false)).toBe('Ctrl+Enter')
  })
})
