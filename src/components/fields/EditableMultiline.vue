<script setup lang="ts">
import { nextTick, onMounted, onScopeDispose, useTemplateRef, watch } from 'vue'
import { LIMITS } from '@/domain/invoice'
import { useIsPaged } from '@/composables/useSheetMode'
import { fieldClass, plainClass } from './fieldClasses'

// Several lines of text (an address, notes). Grows with its content, never scrolls.
// In the paged view: the text with its line breaks, or nothing when empty.
const props = defineProps<{
  modelValue: string
  label?: string
  placeholder?: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const paged = useIsPaged()
const textarea = useTemplateRef<HTMLTextAreaElement>('textarea')

// Chrome sizes the field to its content with `field-sizing: content`. Elsewhere the
// height is set by hand: on each change, and when the width changes the wrapping.
const sizesItself = paged || (typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content'))

function fit(): void {
  const el = textarea.value
  if (sizesItself || !el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

if (!sizesItself) {
  watch(
    () => props.modelValue,
    () => void nextTick(fit),
  )
  let lastWidth = 0
  const observer =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(([entry]) => {
          // Only a change of width rewraps text; reacting to height would loop.
          const width = entry?.contentRect.width ?? 0
          if (width !== lastWidth) {
            lastWidth = width
            fit()
          }
        })
  onMounted(() => {
    fit()
    if (textarea.value) observer?.observe(textarea.value)
    void document.fonts?.ready.then(fit)
  })
  onScopeDispose(() => observer?.disconnect())
}

function onInput(event: Event): void {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
}
</script>

<template>
  <!-- v-text: formatting must never add whitespace inside pre-wrap. -->
  <p
    v-if="paged && modelValue.trim()"
    :class="[plainClass, 'whitespace-pre-wrap']"
    v-text="modelValue"
  ></p>
  <textarea
    v-else-if="!paged"
    ref="textarea"
    rows="1"
    :value="modelValue"
    :aria-label="label"
    :placeholder="placeholder"
    :maxlength="LIMITS.textLength"
    :class="[fieldClass, '[field-sizing:content] resize-none overflow-hidden']"
    @input="onInput"
  ></textarea>
</template>
