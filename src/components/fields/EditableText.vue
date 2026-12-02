<script setup lang="ts">
import { LIMITS } from '@/domain/invoice'
import { fieldClass } from './fieldClasses'

// A single line of text on the sheet. Attributes such as type, inputmode, autocomplete
// and id pass through to the input.
defineProps<{
  modelValue: string
  /** The accessible name, when no visible <label> points at the field. */
  label?: string
  placeholder?: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

function onInput(event: Event): void {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <input
    type="text"
    :value="modelValue"
    :aria-label="label"
    :placeholder="placeholder"
    :maxlength="LIMITS.textLength"
    :class="fieldClass"
    @input="onInput"
  />
</template>
