<script setup lang="ts">
import { Circle, CircleCheck } from '@lucide/vue'
import { computed, useId } from 'vue'
import { sectionHeadingClass } from '@/components/ui/controlClasses'
import { useJumpToField } from '@/composables/useJumpToField'
import { gstChecklist } from '@/domain/checklist'
import { useInvoiceStore } from '@/stores/invoice'

// The GST checklist (PLAN.md §4.5): what a tax invoice usually shows, each ticked or
// "not filled in". Choosing one goes to its field. A reminder only: it never stops an
// export, and it is never printed. Shown only while GST is on.
const store = useInvoiceStore()
const { jump } = useJumpToField()

const items = computed(() => gstChecklist(store.invoice))
const done = computed(() => items.value.filter((item) => item.done).length)
const headingId = useId()
const hintId = useId()
</script>

<template>
  <section v-if="items.length" :aria-labelledby="headingId" data-testid="gst-checklist">
    <div class="flex items-baseline justify-between gap-3">
      <h3 :id="headingId" :class="sectionHeadingClass">GST checklist</h3>
      <span class="text-sm text-fg-muted">{{ done }} of {{ items.length }}</span>
    </div>
    <p :id="hintId" class="mb-2 text-sm text-fg-muted">
      What a tax invoice usually shows. A reminder only: it never stops you exporting.
    </p>
    <ul class="flex flex-col" :aria-describedby="hintId">
      <li v-for="item in items" :key="item.field">
        <button
          type="button"
          class="flex min-h-touch w-full items-center gap-3 rounded-control px-3 text-left text-sm transition-colors outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus pointer-fine:min-h-9 [&_svg]:size-[1.125rem] [&_svg]:shrink-0"
          :data-done="item.done"
          @click="jump(item.field)"
        >
          <CircleCheck v-if="item.done" class="text-success" aria-hidden="true" />
          <Circle v-else class="text-fg-muted" aria-hidden="true" />
          <span class="flex-1">{{ item.label }}</span>
          <span v-if="item.done" class="sr-only">, filled in</span>
          <span v-else class="text-fg-muted">Not filled in</span>
        </button>
      </li>
    </ul>
  </section>
</template>
