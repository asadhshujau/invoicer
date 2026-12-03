<script setup lang="ts">
import { X } from '@lucide/vue'
import { ref } from 'vue'
import IconButton from '@/components/ui/IconButton.vue'
import { RESPONSIBILITY_TEXT } from './responsibility'

// Above the invoice (PLAN.md §4.11): who answers for an invoice. It can be dismissed, but
// only until the page is loaded again, so it is never stored. Part of the app only: never
// on the sheet, in Preview's pages, the PDF or the print view.
const shown = ref(true)

function dismiss(): void {
  shown.value = false
  // The button is gone: focus goes to the start of the page's content, not lost.
  document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
}
</script>

<template>
  <section
    v-if="shown"
    aria-label="Your responsibility"
    class="mb-4 flex items-start gap-2 rounded-card border border-border bg-surface py-2 pr-1 pl-4 text-sm leading-relaxed text-fg-muted print:hidden"
    data-testid="responsibility"
  >
    <p class="min-w-0 flex-1 py-1.5">{{ RESPONSIBILITY_TEXT }}</p>
    <IconButton label="Dismiss" class="shrink-0" @click="dismiss"><X /></IconButton>
  </section>
</template>
