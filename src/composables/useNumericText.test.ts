import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { formatMoney, parseMoney } from '@/domain/currency'
import { useNumericText } from './useNumericText'

function setup(initial = 0, blankZero = false) {
  const stored = ref(initial)
  const commit = vi.fn((value: number) => {
    stored.value = value
  })
  const field = useNumericText({
    value: () => stored.value,
    format: (value) => formatMoney(value, 'MVR'),
    parse: (text) => parseMoney(text, 'MVR'),
    // Up to 10,000.00
    validate: (value) => (value > 1_000_000 ? 'Too large' : null),
    invalidMessage: 'Not a number',
    blankZero,
    commit,
  })
  return { stored, commit, field }
}

describe('useNumericText', () => {
  it('shows the stored value formatted', () => {
    expect(setup(150_050).field.text.value).toBe('1,500.50')
  })

  it('shows nothing for zero when asked, so the placeholder shows', () => {
    expect(setup(0, true).field.text.value).toBe('')
    expect(setup(0, false).field.text.value).toBe('0.00')
  })

  it('saves what people type as they type, and formats it when they leave', () => {
    const { field, commit, stored } = setup()
    field.onFocus()
    field.onInput('1200.5')
    expect(commit).toHaveBeenLastCalledWith(120_050)
    expect(field.text.value).toBe('1200.5')
    field.onBlur()
    expect(stored.value).toBe(120_050)
    expect(field.text.value).toBe('1,200.50')
  })

  it('accepts thousands separators', () => {
    const { field, commit } = setup()
    field.onInput('1,000')
    expect(commit).toHaveBeenLastCalledWith(100_000)
  })

  it('treats an emptied field as zero', () => {
    const { field, commit } = setup(500)
    field.onInput('')
    expect(commit).toHaveBeenLastCalledWith(0)
  })

  it('keeps text that is not a number, with a message, and saves nothing', () => {
    const { field, commit, stored } = setup(500)
    field.onFocus()
    field.onInput('12a')
    field.onBlur()
    expect(commit).not.toHaveBeenCalled()
    expect(stored.value).toBe(500)
    expect(field.text.value).toBe('12a')
    expect(field.message.value).toBe('Not a number')
  })

  it('refuses a value the validator rejects, and clears the message once fixed', () => {
    const { field, commit } = setup()
    field.onInput('50000')
    expect(field.message.value).toBe('Too large')
    expect(commit).not.toHaveBeenCalled()
    field.onInput('50')
    expect(field.message.value).toBeNull()
    expect(commit).toHaveBeenLastCalledWith(5_000)
  })

  it('does not save a value that has not changed', () => {
    const { field, commit } = setup(5_000)
    field.onInput('50.00')
    expect(commit).not.toHaveBeenCalled()
  })

  it('shows a change made elsewhere, unless the person is typing here', async () => {
    const { field, stored } = setup(100)
    stored.value = 200
    await nextTick()
    expect(field.text.value).toBe('2.00')

    field.onFocus()
    field.onInput('3')
    stored.value = 999
    await nextTick()
    expect(field.text.value).toBe('3')
  })
})
