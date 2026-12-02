<script setup lang="ts">
import { computed } from 'vue'
import type { PageSegment } from '@/composables/usePagination'
import { useIsPaged } from '@/composables/useSheetMode'
import InvoiceMeta from '../InvoiceMeta.vue'
import ItemsTable from '../ItemsTable.vue'
import NotesBlock from '../NotesBlock.vue'
import PaymentsBlock from '../PaymentsBlock.vue'
import PartyBlock from '../PartyBlock.vue'
import TotalsBlock from '../TotalsBlock.vue'

// Classic: serif type, the title and rules in the accent colour.
// Narrow sheet (a phone): one column, title and details first, then the parties.
// Wide sheet: the parties on the left, title and details on the right.
// At paper width the sheet is the real page: page size, margins in mm, type in pt;
// on a touch screen the editing view keeps its type at 16 px, so fields are comfortable
// to type in.
//
// In the paged view it draws the segments it is given: one page's share of the sheet
// (`page`), or the whole sheet in one column for measuring. The parts are spaced by
// their top margins, which a page drops from its first part, as usePagination assumes.
const props = defineProps<{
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
]
const shown = computed(() => props.segments ?? WHOLE_SHEET)

const editClass =
  'rounded-sheet px-4 py-6 text-base shadow-sheet @paper:min-h-(--page-height) @paper:px-[16mm] @paper:py-[15mm] @paper:text-[10.5pt] @table:px-10 @table:py-10 @paper:touch-edit:text-base'
const pagedClass = 'px-[16mm] py-[15mm] text-[10.5pt]'
const pageClass = 'h-(--page-height) overflow-hidden *:first:mt-0'
</script>

<template>
  <article
    aria-label="Invoice"
    :class="[
      'bg-paper font-serif leading-normal text-ink',
      paged ? pagedClass : editClass,
      page && pageClass,
    ]"
  >
    <template v-for="(segment, index) in shown" :key="`${segment.kind}-${index}`">
      <div
        v-if="segment.kind === 'header'"
        data-block="header"
        class="grid gap-8 @table:grid-cols-2 @table:gap-x-10 @table:gap-y-6"
      >
        <InvoiceMeta class="@table:col-start-2 @table:row-span-2 @table:row-start-1" />
        <PartyBlock side="from" class="@table:col-start-1 @table:row-start-1" />
        <PartyBlock side="to" class="@table:col-start-1 @table:row-start-2" />
      </div>
      <ItemsTable
        v-else-if="segment.kind === 'rows'"
        :line-ids="paged ? segment.ids : undefined"
        class="mt-10"
      />
      <TotalsBlock v-else-if="segment.kind === 'totals'" data-block="totals" class="mt-6" />
      <PaymentsBlock v-else-if="segment.kind === 'payments'" data-block="payments" class="mt-8" />
      <NotesBlock v-else data-block="notes" class="mt-10" />
    </template>
  </article>
</template>
