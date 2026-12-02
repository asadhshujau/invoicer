<script setup lang="ts">
import { computed } from 'vue'
import { useInvoiceStore, type SaveState } from '@/stores/invoice'

// "Saved" / "Saving…" in the top bar. Not announced to screen readers on every change,
// which would be constant chatter; failures are announced by StorageNotice instead.
const store = useInvoiceStore()

const STATES: Record<SaveState, { label: string; dot: string }> = {
  saved: { label: 'Saved', dot: 'bg-success' },
  pending: { label: 'Saving…', dot: 'bg-fg-muted' },
  saving: { label: 'Saving…', dot: 'bg-fg-muted' },
  error: { label: 'Not saved', dot: 'bg-danger' },
  off: { label: 'Not saving', dot: 'bg-warning' },
}

const state = computed(() => STATES[store.saveState])
</script>

<template>
  <p class="flex items-center gap-1.5 text-sm text-fg-muted" data-testid="save-indicator">
    <span :class="['size-2 rounded-full transition-colors', state.dot]" aria-hidden="true"></span>
    {{ state.label }}
  </p>
</template>
