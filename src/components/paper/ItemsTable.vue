<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import { useIsPaged } from '@/composables/useSheetMode'
import { LIMITS } from '@/domain/invoice'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import ItemRow from './ItemRow.vue'

// The line items: column headings (in a wide sheet), the rows, and "Add line".
// In the paged view: only the rows given (a page's share), with the headings above them
// and no controls; the column the row menus take while editing is dropped.
const props = defineProps<{ lineIds?: readonly string[] }>()

const store = useInvoiceStore()
const paged = useIsPaged()

const rows = computed(() => {
  const { items } = store.invoice
  if (!props.lineIds) return items
  const byId = new Map(items.map((item) => [item.id, item]))
  return props.lineIds.flatMap((id) => byId.get(id) ?? [])
})
const numbers = computed(
  () => new Map(store.invoice.items.map((item, index) => [item.id, index + 1])),
)
const ui = useUiStore()

const headingId = useId()
const section = useTemplateRef<HTMLElement>('section')
const addButton = useTemplateRef<HTMLButtonElement>('addButton')

const amounts = computed(
  () => new Map(store.totals.lines.map((line) => [line.id, line.amountMinor])),
)

async function focusDescription(id: string): Promise<void> {
  await nextTick()
  section.value
    ?.querySelector<HTMLInputElement>(`[data-line-id="${id}"] [data-field="description"]`)
    ?.focus()
}

function addLine(afterId?: string): void {
  const id = store.addLine(afterId)
  if (id) void focusDescription(id)
}

function duplicateLine(id: string): void {
  const copy = store.duplicateLine(id)
  if (copy) void focusDescription(copy)
}

function removeLine(id: string): void {
  const removed = store.removeLine(id)
  if (!removed) return
  ui.offerUndo('Line deleted', () => {
    store.restoreLine(removed)
    void focusDescription(removed.line.id)
  })
  // Focus goes to the line that took its place, so the keyboard user is not lost.
  const next = store.invoice.items[Math.min(removed.index, store.invoice.items.length - 1)]
  if (next) void focusDescription(next.id)
  else addButton.value?.focus()
}
</script>

<template>
  <section
    ref="section"
    :aria-labelledby="headingId"
    :class="
      paged
        ? '[--items-cols:minmax(0,1fr)_4.5em_7.5em_7.5em]'
        : '[--items-cols:minmax(0,1fr)_4.5em_7.5em_7.5em_2.75rem]'
    "
  >
    <h2 :id="headingId" class="sr-only">Line items</h2>

    <!-- The small type is on the labels, not the grid: the column widths are in em and
         must resolve at the same size as the rows'. -->
    <div
      aria-hidden="true"
      data-items-head
      :class="[
        'hidden grid-cols-(--items-cols) gap-x-3 border-b-2 border-accent pb-[0.4em] @table:grid [&>span]:text-sheet-xs [&>span]:font-medium [&>span]:tracking-[0.12em] [&>span]:text-ink-muted [&>span]:uppercase',
        // Modern: a band of the accent colour, its padding taken back so the columns line up.
        'tpl-modern:-mx-[0.6em] tpl-modern:rounded-[0.3em] tpl-modern:border-b-0 tpl-modern:bg-accent tpl-modern:px-[0.6em] tpl-modern:py-[0.45em] tpl-modern:[&>span]:text-on-accent',
        'tpl-minimal:border-b tpl-minimal:border-ink',
      ]"
    >
      <span>Description</span>
      <span class="text-right">Qty</span>
      <span class="text-right">Unit price</span>
      <span class="text-right">Amount</span>
    </div>

    <ol class="flex flex-col gap-3 @table:gap-0">
      <ItemRow
        v-for="item in rows"
        :key="item.id"
        :item="item"
        :number="numbers.get(item.id) ?? 0"
        :amount-minor="amounts.get(item.id) ?? 0"
        :is-last="item.id === store.invoice.items.at(-1)?.id"
        @add-after="addLine(item.id)"
        @duplicate="duplicateLine(item.id)"
        @remove="removeLine(item.id)"
      />
    </ol>

    <button
      v-if="!paged"
      ref="addButton"
      type="button"
      :disabled="!store.canAddLine"
      class="mt-3 -ml-[0.3em] inline-flex min-h-touch items-center gap-[0.4em] rounded-[0.25em] px-[0.3em] font-medium text-accent outline-none hover:ring-1 hover:ring-sheet-hover focus-visible:ring-2 focus-visible:ring-sheet-focus disabled:opacity-50 pointer-fine:min-h-0 pointer-fine:py-[0.2em]"
      @click="addLine()"
    >
      <Plus class="size-[1.1em]" aria-hidden="true" />
      Add line
    </button>
    <p v-if="!paged && !store.canAddLine" class="mt-1 text-sheet-sm text-ink-muted">
      An invoice can have up to {{ LIMITS.items }} lines.
    </p>
  </section>
</template>
