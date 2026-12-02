<script setup lang="ts" generic="T extends string">
import { RadioGroupItem, RadioGroupRoot } from 'reka-ui'

// A row of mutually exclusive choices (a radio group underneath). Arrow keys move
// between them. Give it a name with aria-label or aria-labelledby. `dense` sizes each
// choice to its word, with less padding, for a crowded bar.
const props = defineProps<{
  modelValue: T
  options: readonly { value: T; label: string; title?: string }[]
  dense?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

function onUpdate(value: unknown): void {
  const option = props.options.find((candidate) => candidate.value === value)
  if (option) emit('update:modelValue', option.value)
}
</script>

<template>
  <RadioGroupRoot
    :model-value="modelValue"
    orientation="horizontal"
    :class="dense ? 'auto-cols-auto' : 'auto-cols-fr'"
    class="inline-grid grid-flow-col gap-1 rounded-control border border-border bg-surface-muted p-1"
    @update:model-value="onUpdate"
  >
    <RadioGroupItem
      v-for="option in options"
      :key="option.value"
      :value="option.value"
      :title="option.title"
      :class="dense ? 'px-3' : 'px-4'"
      class="min-h-touch rounded-[calc(var(--radius-control)-0.25rem)] text-sm font-medium text-fg-muted transition-colors outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-focus data-[state=checked]:bg-surface data-[state=checked]:text-fg data-[state=checked]:ring-1 data-[state=checked]:ring-border-strong pointer-fine:min-h-8"
    >
      {{ option.label }}
    </RadioGroupItem>
  </RadioGroupRoot>
</template>
