<script setup lang="ts">
import { useId } from 'vue'
import { useNumericText } from '@/composables/useNumericText'
import { inputClass } from './controlClasses'

// A number typed into the settings: a rate, an amount, an exchange rate. Stored as a
// scaled integer; how it is read and shown comes from the domain through `parse` and
// `format`. What cannot be used stays as typed with a message, and is not stored.
// `before` and `after` are short units beside the field ("%", "MVR").
const props = withDefaults(
  defineProps<{
    modelValue: number
    label: string
    /** Hide the label visually, when the row already says what the field is. */
    labelHidden?: boolean
    format: (value: number) => string
    parse: (text: string) => number | null
    validate?: (value: number) => string | null
    invalidMessage: string
    before?: string
    after?: string
    placeholder?: string
    blankZero?: boolean
    /** Tailwind width for the input. */
    width?: string
  }>(),
  {
    labelHidden: false,
    validate: undefined,
    before: undefined,
    after: undefined,
    placeholder: undefined,
    blankZero: false,
    width: 'w-24',
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

const number = useNumericText({
  value: () => props.modelValue,
  format: (value) => props.format(value),
  parse: (text) => props.parse(text),
  validate: (value) => props.validate?.(value) ?? null,
  invalidMessage: props.invalidMessage,
  blankZero: props.blankZero,
  commit: (value) => emit('update:modelValue', value),
})

const id = useId()
const messageId = useId()
</script>

<template>
  <div>
    <label :for="id" :class="labelHidden ? 'sr-only' : 'block text-sm font-medium'">
      {{ label }}
    </label>
    <div :class="['flex items-center gap-2', !labelHidden && 'mt-1']">
      <span v-if="before" class="text-sm text-fg-muted">{{ before }}</span>
      <input
        :id="id"
        :value="number.text.value"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        :placeholder="placeholder"
        :aria-invalid="number.message.value ? 'true' : undefined"
        :aria-describedby="number.message.value ? messageId : undefined"
        :class="[inputClass, width, 'text-right tabular-nums']"
        @input="number.onInput(($event.target as HTMLInputElement).value)"
        @focus="number.onFocus"
        @blur="number.onBlur"
      />
      <span v-if="after" class="text-sm text-fg-muted">{{ after }}</span>
    </div>
    <p v-if="number.message.value" :id="messageId" class="mt-1 text-sm text-danger">
      {{ number.message.value }}
    </p>
  </div>
</template>
