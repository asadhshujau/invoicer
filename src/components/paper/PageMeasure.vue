<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { usePageStyle } from '@/composables/usePageStyle'
import { usePagination } from '@/composables/usePagination'
import { provideSheetMode } from '@/composables/useSheetMode'
import { useInvoiceStore } from '@/stores/invoice'
import ClassicTemplate from './templates/ClassicTemplate.vue'

// The whole sheet in one paged column, out of sight, for usePagination to measure.
// Laid out at true page width (visibility: hidden still lays out), never shown.
provideSheetMode('paged')
const store = useInvoiceStore()
const pagination = usePagination()
const pageStyle = usePageStyle()
const style = computed(() => ({
  ...pageStyle.value,
  '--accent': store.invoice.appearance.accent,
}))

const root = useTemplateRef<HTMLElement>('root')
let detach: (() => void) | null = null
onMounted(() => {
  if (root.value) detach = pagination.attach(root.value)
})
onBeforeUnmount(() => detach?.())
</script>

<template>
  <div
    ref="root"
    class="pointer-events-none invisible fixed top-0 left-[-10000px]"
    :style="style"
    aria-hidden="true"
    inert
  >
    <div class="@container w-(--page-width)" data-sheet="paged">
      <ClassicTemplate :segments="pagination.allSegments.value" />
    </div>
  </div>
</template>
