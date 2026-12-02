<script setup lang="ts">
import { computed } from 'vue'
import { usePageStyle } from '@/composables/usePageStyle'
import { usePagination } from '@/composables/usePagination'
import { provideSheetMode } from '@/composables/useSheetMode'
import { useInvoiceStore } from '@/stores/invoice'
import ClassicTemplate from './templates/ClassicTemplate.vue'

// The paged view (PLAN.md §5.5): the invoice as real pages, read-only, at true size.
// Preview, the PDF file and the print view all draw this, from the one page plan.
// Each page is its own size container, so its layout never depends on the screen.
withDefaults(defineProps<{ framed?: boolean }>(), { framed: false })

provideSheetMode('paged')
const store = useInvoiceStore()
const { pages } = usePagination()
const pageStyle = usePageStyle()
const style = computed(() => ({
  ...pageStyle.value,
  '--accent': store.invoice.appearance.accent,
}))
</script>

<template>
  <div
    class="flex flex-col items-start gap-6"
    :style="style"
    data-paged
    data-testid="paged-invoice"
  >
    <div
      v-for="(segments, index) in pages"
      :key="index"
      :class="['@container w-(--page-width) shrink-0 bg-paper', framed && 'shadow-sheet']"
      data-sheet="paged"
      data-page
    >
      <ClassicTemplate :segments="segments" page />
    </div>
  </div>
</template>
