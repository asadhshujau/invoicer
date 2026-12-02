import { ref, watch, type Ref } from 'vue'

export interface NumericTextOptions {
  /** The stored value, as a scaled integer. */
  value: () => number
  format: (value: number) => string
  /** Returns null for text that is not a number. */
  parse: (text: string) => number | null
  /** A message when a parsed value cannot be used (too large, for example), else null. */
  validate?: (value: number) => string | null
  /** Shown when the text is not a number. */
  invalidMessage: string
  /** Show nothing rather than a formatted zero, so the placeholder shows instead. */
  blankZero?: boolean
  commit: (value: number) => void
}

export interface NumericText {
  text: Ref<string>
  /** Why the typed text was not used, or null. */
  message: Ref<string | null>
  onInput: (text: string) => void
  onFocus: () => void
  onBlur: () => void
}

/**
 * Text entry for a number stored as a scaled integer (PLAN.md §4.3): people type
 * "1,200.50" or "1200.5", the value is saved as they type, and the text is formatted
 * when they leave the field. Text that cannot be used stays as typed, with a message,
 * so nothing is lost silently; the stored value keeps the last good number.
 */
export function useNumericText(options: NumericTextOptions): NumericText {
  const display = (value: number) => (options.blankZero && value === 0 ? '' : options.format(value))

  const text = ref(display(options.value()))
  const message = ref<string | null>(null)
  let focused = false

  // A change from elsewhere (undo, another field) shows unless the person is typing here.
  watch(options.value, (value) => {
    if (focused) return
    text.value = display(value)
    message.value = null
  })

  function onInput(raw: string): void {
    text.value = raw
    const parsed = raw.trim() === '' ? 0 : options.parse(raw)
    if (parsed === null) {
      message.value = options.invalidMessage
      return
    }
    message.value = options.validate?.(parsed) ?? null
    if (message.value === null && parsed !== options.value()) options.commit(parsed)
  }

  function onFocus(): void {
    focused = true
  }

  function onBlur(): void {
    focused = false
    if (message.value === null) text.value = display(options.value())
  }

  return { text, message, onInput, onFocus, onBlur }
}
