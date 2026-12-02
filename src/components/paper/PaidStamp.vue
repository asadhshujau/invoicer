<script setup lang="ts">
import { computed } from 'vue'
import { useIsPaged } from '@/composables/useSheetMode'
import { formatDate } from '@/domain/dates'

// The PAID stamp (PLAN.md §4.6): a rotated rubber-stamp mark with the date of the final
// payment. Shown, on the sheet and in every export, exactly when the invoice is paid;
// the parent decides that from the totals. It presses on while editing, and is still
// in the paged view, so a capture never catches it mid-way.
const props = defineProps<{ date: string | null }>()
const paged = useIsPaged()
const dateText = computed(() => (props.date ? formatDate(props.date) : ''))
</script>

<template>
  <p
    :class="[
      'inline-flex -rotate-12 flex-col items-center rounded-[0.2em] border-[0.15em] border-stamp px-[0.6em] py-[0.3em] font-sans leading-none text-stamp uppercase opacity-90',
      !paged && 'motion-safe:animate-stamp-in',
    ]"
    data-testid="paid-stamp"
  >
    <span class="text-[2em] font-bold tracking-[0.15em]">Paid</span>
    <span v-if="dateText" class="mt-[0.35em] text-[0.7em] font-semibold tracking-[0.08em]">
      <span class="sr-only">on </span>{{ dateText }}
    </span>
  </p>
</template>
