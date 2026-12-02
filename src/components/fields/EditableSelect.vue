<script setup lang="ts" generic="T extends string">
import { ChevronDown } from '@lucide/vue'
import { fieldWrapperClass } from './fieldClasses'

// A choice on the sheet, using the browser's own select so phones show their native
// picker. Classes go to the visible wrapper; `id` goes to the select, for a <label for>.
const props = defineProps<{
  id?: string
  modelValue: T
  options: readonly { value: T; label: string }[]
  label?: string
  /** Size to the chosen option instead of filling the width. */
  fit?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

function onChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  const option = props.options.find((candidate) => candidate.value === value)
  if (option) emit('update:modelValue', option.value)
}
</script>

<template>
  <span :class="[fieldWrapperClass, fit && 'w-auto!']">
    <select
      :id="id"
      :value="modelValue"
      :aria-label="label"
      :class="fit ? '[field-sizing:content]' : 'w-full'"
      class="min-w-0 cursor-pointer appearance-none bg-transparent pr-[1.1em] text-inherit outline-none pointer-coarse:min-h-touch"
      @change="onChange"
    >
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>
    <ChevronDown
      class="pointer-events-none absolute right-[0.3em] size-[0.9em] text-ink-muted"
      aria-hidden="true"
    />
  </span>
</template>
