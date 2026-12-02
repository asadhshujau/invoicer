<script setup lang="ts">
import { formatDate, isIsoDate } from '@/domain/dates'
import { useIsPaged } from '@/composables/useSheetMode'
import { fieldWrapperClass, plainClass } from './fieldClasses'

// A date shown as finished text ("2 Dec 2026") over the browser's own date input, which
// is invisible but takes the tap or click, so phones get their native date picker.
// Classes go to the visible wrapper; `id` goes to the input, for a <label for>.
// In the paged view: the date as text, or nothing when there is none.
const props = defineProps<{
  id?: string
  /** ISO date (yyyy-mm-dd), or null when there is none. */
  modelValue: string | null
  label: string
  placeholder?: string
  /** Whether the date may be removed. */
  clearable?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()
const paged = useIsPaged()

function onChange(event: Event): void {
  const input = event.target as HTMLInputElement
  if (isIsoDate(input.value)) {
    emit('update:modelValue', input.value)
  } else if (input.value === '' && props.clearable) {
    emit('update:modelValue', null)
  } else {
    // A required date that was cleared: show the stored one again.
    input.value = props.modelValue ?? ''
  }
}

function openPicker(event: Event): void {
  const input = event.currentTarget as HTMLInputElement
  try {
    // On computers a click otherwise lands in the day/month/year boxes, out of sight.
    input.showPicker()
  } catch {
    // Not allowed here (no user gesture, or inside a cross-origin frame): the input
    // still accepts typing and the browser's own keys.
  }
}
</script>

<template>
  <span v-if="paged && modelValue" :class="plainClass">{{ formatDate(modelValue) }}</span>
  <span v-else-if="!paged" :class="[fieldWrapperClass, 'cursor-pointer']">
    <span aria-hidden="true" :class="{ 'text-ink-placeholder': !modelValue }">
      {{ modelValue ? formatDate(modelValue) : placeholder }}
    </span>
    <input
      :id="id"
      type="date"
      :value="modelValue ?? ''"
      :aria-label="label"
      :required="!clearable"
      class="absolute inset-0 size-full cursor-pointer opacity-0"
      @change="onChange"
      @click="openPicker"
      @keydown.enter.prevent="openPicker"
    />
  </span>
</template>
