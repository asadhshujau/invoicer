<script setup lang="ts">
import { computed } from 'vue'
import type { PageSegment } from '@/composables/usePagination'
import { useIsPaged } from '@/composables/useSheetMode'
import type { TemplateName } from '@/domain/invoice'
import ItemsTable from './ItemsTable.vue'
import NotesBlock from './NotesBlock.vue'
import PaymentsBlock from './PaymentsBlock.vue'
import SignatureBlock from './SignatureBlock.vue'
import TotalsBlock from './TotalsBlock.vue'

// The page every template shares (PLAN.md §4.10): its size, margins and type, and the
// blocks below the header. A template gives the header's arrangement (the `header`
// slot), its type family through `class`, and its name, which blocks read through the
// tpl-modern: and tpl-minimal: variants for their own touches.
//
// At paper width the sheet is the real page: page size, margins in mm, type in pt; on a
// touch screen the editing view keeps its type at 16 px, so fields are comfortable to
// type in. The table step's padding stops at paper width: Tailwind orders container
// queries in mm before those in rem, so a plain @table: padding would win over @paper:'s.
// The wider left padding on touch makes room for the lines' 44 px drag grips.
//
// In the paged view it draws the segments it is given: one page's share of the sheet
// (`page`), or the whole sheet in one column for measuring. The parts are spaced by
// their top margins, which a page drops from its first part, as usePagination assumes.
const props = defineProps<{
  template: TemplateName
  segments?: readonly PageSegment[]
  /** One page: exactly the page's height, with nothing showing beyond it. */
  page?: boolean
}>()

const paged = useIsPaged()

const WHOLE_SHEET: readonly PageSegment[] = [
  { kind: 'header' },
  { kind: 'rows', ids: [] },
  { kind: 'totals' },
  { kind: 'payments' },
  { kind: 'notes' },
  { kind: 'signature' },
]
const shown = computed(() => props.segments ?? WHOLE_SHEET)

const editClass =
  'rounded-sheet px-4 py-6 text-base shadow-sheet @paper:min-h-(--page-height) @paper:px-[16mm] @paper:py-[15mm] @paper:text-[10.5pt] @table:@max-paper:px-10 @table:@max-paper:py-10 @table:@max-paper:touch-edit:pl-12 @paper:touch-edit:text-base'
const pagedClass = 'px-[16mm] py-[15mm] text-[10.5pt]'
const pageClass = 'h-(--page-height) overflow-hidden *:first:mt-0'
</script>

<template>
  <article
    aria-label="Invoice"
    :data-template="template"
    :class="['bg-paper leading-normal text-ink', paged ? pagedClass : editClass, page && pageClass]"
  >
    <template v-for="(segment, index) in shown" :key="`${segment.kind}-${index}`">
      <slot v-if="segment.kind === 'header'" name="header" />
      <ItemsTable
        v-else-if="segment.kind === 'rows'"
        :line-ids="paged ? segment.ids : undefined"
        class="mt-10"
      />
      <TotalsBlock v-else-if="segment.kind === 'totals'" data-block="totals" class="mt-6" />
      <PaymentsBlock v-else-if="segment.kind === 'payments'" data-block="payments" class="mt-8" />
      <NotesBlock v-else-if="segment.kind === 'notes'" data-block="notes" class="mt-10" />
      <SignatureBlock v-else data-block="signature" class="mt-10" />
    </template>
  </article>
</template>
