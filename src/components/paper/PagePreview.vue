<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { usePagination } from '@/composables/usePagination'
import PagedInvoice from './PagedInvoice.vue'

// Preview on a phone (PLAN.md §4.1): the real pages, scaled down to fit the screen.
// Scaled with a transform, which never changes the pages' own layout.
const { tooTall } = usePagination()

const outer = useTemplateRef<HTMLElement>('outer')
const inner = useTemplateRef<HTMLElement>('inner')
const scale = ref(1)
const height = ref(0)

function fit(): void {
  if (!outer.value || !inner.value) return
  const width = inner.value.offsetWidth
  scale.value = width > 0 ? Math.min(1, outer.value.clientWidth / width) : 1
  height.value = inner.value.offsetHeight * scale.value
}

const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
onMounted(() => {
  if (outer.value) observer?.observe(outer.value)
  if (inner.value) observer?.observe(inner.value)
  fit()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section aria-label="Preview" class="flex flex-col gap-3" data-testid="preview">
    <p
      v-if="tooTall.length"
      role="status"
      class="rounded-control border border-warning px-3 py-2 text-sm text-fg"
    >
      Too long to fit on one page, so it is cut off: {{ tooTall.join(', ') }}. Shorten it to show it
      in full.
    </p>
    <div ref="outer" class="w-full overflow-hidden" :style="{ height: `${height}px` }">
      <div ref="inner" class="w-max origin-top-left" :style="{ transform: `scale(${scale})` }">
        <PagedInvoice framed />
      </div>
    </div>
  </section>
</template>
