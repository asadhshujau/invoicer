<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import { useNumericText } from '@/composables/useNumericText'
import { useIsPaged } from '@/composables/useSheetMode'
import { fieldClass, plainClass } from './fieldClasses'

// A number stored as a scaled integer: a quantity, a price, a rate. How it is read and
// shown comes from the domain through `parse` and `format`. Attributes (class, id…) go
// to the input, not the message below it. In the paged view: the formatted value.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue: number
    format: (value: number) => string
    parse: (text: string) => number | null
    /** A message when a value cannot be used, else null. */
    validate?: (value: number) => string | null
    invalidMessage?: string
    label?: string
    placeholder?: string
    blankZero?: boolean
    /**
     * Off when the parent shows the message itself (see the `message` event), for
     * example below a whole table row. Pass `describedby` to link to it.
     */
    showMessage?: boolean
    describedby?: string
  }>(),
  {
    validate: undefined,
    invalidMessage: 'Enter a number, like 1,200.50',
    label: undefined,
    placeholder: undefined,
    blankZero: false,
    showMessage: true,
    describedby: undefined,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: number]
  message: [message: string | null]
}>()

const { text, message, onInput, onFocus, onBlur } = useNumericText({
  value: () => props.modelValue,
  format: (value) => props.format(value),
  parse: (raw) => props.parse(raw),
  validate: (value) => props.validate?.(value) ?? null,
  invalidMessage: props.invalidMessage,
  blankZero: props.blankZero,
  commit: (value) => emit('update:modelValue', value),
})

const paged = useIsPaged()
const messageId = useId()
const describedBy = computed(() => {
  if (!message.value) return undefined
  return props.showMessage ? messageId : props.describedby
})

watch(message, (value) => emit('message', value))

function handleInput(event: Event): void {
  onInput((event.target as HTMLInputElement).value)
}
</script>

<template>
  <span v-if="paged" v-bind="$attrs" :class="[plainClass, 'tabular-nums']">
    {{ format(modelValue) }}
  </span>
  <input
    v-else
    v-bind="$attrs"
    type="text"
    inputmode="decimal"
    autocomplete="off"
    :value="text"
    :aria-label="label"
    :aria-invalid="message ? 'true' : undefined"
    :aria-describedby="describedBy"
    :placeholder="placeholder"
    :class="[fieldClass, 'tabular-nums']"
    @input="handleInput"
    @focus="onFocus"
    @blur="onBlur"
  />
  <p
    v-if="!paged && showMessage && message"
    :id="messageId"
    class="mt-1 text-sheet-sm leading-snug text-sheet-danger"
  >
    {{ message }}
  </p>
</template>
