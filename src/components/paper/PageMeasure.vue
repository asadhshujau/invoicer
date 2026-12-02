<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { usePageStyle } from '@/composables/usePageStyle'
import { usePagination } from '@/composables/usePagination'
import { useSheetColors } from '@/composables/useSheetColors'
import { provideSheetMode } from '@/composables/useSheetMode'
import TemplateSheet from './TemplateSheet.vue'

// The whole sheet in one paged column, out of sight, for usePagination to measure.
// Laid out at true page width (visibility: hidden still lays out), never shown.
provideSheetMode('paged')
const pagination = usePagination()
const pageStyle = usePageStyle()
const colors = useSheetColors()
const style = computed(() => ({ ...pageStyle.value, ...colors.value }))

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
      <TemplateSheet :segments="pagination.allSegments.value" />
    </div>
  </div>
</template>
