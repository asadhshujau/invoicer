<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import { focusLine } from '@/composables/useJumpToField'
import { shortcutFor } from '@/composables/useShortcuts'
import { useIsPaged } from '@/composables/useSheetMode'
import { useSortableRows } from '@/composables/useSortableRows'
import { LIMITS } from '@/domain/invoice'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import ItemPicker from './ItemPicker.vue'
import ItemRow from './ItemRow.vue'

// The line items: column headings (in a wide sheet), the rows, and "Add line".
// In the paged view: only the rows given (a page's share), with the headings above them
// and no controls; the column the row menus take while editing is dropped.
// While editing, rows reorder by dragging their grip, by Alt+↑/↓, or from the row menu.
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
const addButtonClass =
  '-ml-[0.3em] inline-flex min-h-touch items-center gap-[0.4em] rounded-[0.25em] px-[0.3em] font-medium text-accent outline-none hover:ring-1 hover:ring-sheet-hover focus-visible:ring-2 focus-visible:ring-sheet-focus disabled:opacity-50 pointer-fine:min-h-0 pointer-fine:py-[0.2em]'
const addButton = useTemplateRef<HTMLButtonElement>('addButton')
const list = ref<HTMLElement | null>(null)

const amounts = computed(
  () => new Map(store.totals.lines.map((line) => [line.id, line.amountMinor])),
)

// A dropped row is already where it belongs: its move is not animated again.
const dropping = ref(false)
useSortableRows(list, {
  rows: '[data-line-id]',
  idKey: 'lineId',
  handle: '[data-drag-handle]',
  enabled: computed(() => !paged),
  onMove(id, toIndex) {
    dropping.value = true
    if (store.moveLine(id, toIndex)) announceMove(toIndex)
    void nextTick(() => {
      dropping.value = false
    })
  },
})

function announceMove(toIndex: number): void {
  ui.announce(`Moved to line ${toIndex + 1} of ${store.invoice.items.length}`)
}

function setList(element: unknown): void {
  const el = element && typeof element === 'object' && '$el' in element ? element.$el : element
  list.value = el instanceof HTMLElement ? el : null
}

function addLine(afterId?: string): void {
  const id = store.addLine(afterId)
  if (id) void focusLine(id)
}

function duplicateLine(id: string): void {
  const copy = store.duplicateLine(id)
  if (copy) void focusLine(copy)
}

function removeLine(id: string): void {
  const removed = store.removeLine(id)
  if (!removed) return
  ui.offerUndo('Line deleted', () => {
    store.restoreLine(removed)
    void focusLine(removed.line.id)
  })
  // Focus goes to the line that took its place, so the keyboard user is not lost.
  const next = store.invoice.items[Math.min(removed.index, store.invoice.items.length - 1)]
  if (next) void focusLine(next.id)
  else addButton.value?.focus()
}

/**
 * Moves a line one place by keyboard or the row menu. Moving a row in the page takes
 * focus from whatever was focused in it, so focus, and the caret in a field, are put
 * back; from the row menu, focus goes to the row's menu button.
 */
async function moveLine(id: string, by: -1 | 1): Promise<void> {
  const index = store.invoice.items.findIndex((item) => item.id === id)
  const row = list.value?.querySelector<HTMLElement>(`[data-line-id="${CSS.escape(id)}"]`)
  const active = document.activeElement
  const target =
    active instanceof HTMLElement && row?.contains(active)
      ? active
      : row?.querySelector<HTMLElement>('[data-row-menu]')
  const caret =
    active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement
      ? { start: active.selectionStart, end: active.selectionEnd }
      : null
  if (!store.moveLine(id, index + by)) return
  announceMove(index + by)
  await nextTick()
  // After the menu has put focus back on its button, which the move may have undone.
  requestAnimationFrame(() => {
    if (!target?.isConnected || document.activeElement === target) return
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'nearest' })
    if (caret && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
      target.setSelectionRange(caret.start, caret.end)
    }
  })
}

/** The shortcuts that act on the line that has focus (PLAN.md §4.10). */
function onKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented) return
  const action = shortcutFor(event)
  if (action === null || action === 'export') return
  const row =
    event.target instanceof Element ? event.target.closest<HTMLElement>('[data-line-id]') : null
  const id = row?.dataset.lineId
  if (!id) return
  event.preventDefault()
  if (action === 'addLine') addLine(id)
  else if (action === 'deleteLine') removeLine(id)
  else void moveLine(id, action === 'moveLineUp' ? -1 : 1)
}

/** A row on its way out can no longer be focused or read out, though it is still seen. */
function leaving(element: Element): void {
  if (element instanceof HTMLElement) element.inert = true
}

// Rows slide in, fade out and slide to a new place; never in the paged view, which is
// captured, and not at all with reduced motion.
const motion = computed(() =>
  paged
    ? {}
    : {
        enterFromClass: 'opacity-0 -translate-y-1',
        enterActiveClass: 'motion-safe:transition motion-safe:duration-200 motion-safe:ease-out',
        leaveActiveClass:
          'motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-in absolute! inset-x-0',
        leaveToClass: 'opacity-0',
        moveClass: dropping.value
          ? 'no-move'
          : 'motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out',
      },
)
</script>

<template>
  <section
    :aria-labelledby="headingId"
    :class="
      paged
        ? '[--items-cols:minmax(0,1fr)_4.5em_7.5em_7.5em]'
        : '[--items-cols:minmax(0,1fr)_4.5em_7.5em_7.5em_2.75rem]'
    "
    @keydown="onKeydown"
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

    <!-- Keyed by the invoice: a whole new invoice (New, import, undo) replaces the list
         rather than animating every row out and in. -->
    <TransitionGroup
      :key="store.invoice.id"
      :ref="setList"
      tag="ol"
      class="relative flex flex-col gap-3 @table:gap-0"
      v-bind="motion"
      @before-leave="leaving"
    >
      <ItemRow
        v-for="(item, index) in rows"
        :key="item.id"
        :item="item"
        :number="numbers.get(item.id) ?? 0"
        :amount-minor="amounts.get(item.id) ?? 0"
        :is-last="item.id === store.invoice.items.at(-1)?.id"
        :can-move-up="!paged && index > 0"
        :can-move-down="!paged && index < rows.length - 1"
        @add-after="addLine(item.id)"
        @duplicate="duplicateLine(item.id)"
        @remove="removeLine(item.id)"
        @move="moveLine(item.id, $event)"
      />
    </TransitionGroup>

    <div v-if="!paged" class="mt-3 flex flex-wrap items-center gap-x-4">
      <button
        ref="addButton"
        type="button"
        :disabled="!store.canAddLine"
        :class="addButtonClass"
        @click="addLine()"
      >
        <Plus class="size-[1.1em]" aria-hidden="true" />
        Add line
      </button>
      <ItemPicker :button-class="addButtonClass" />
    </div>
    <p v-if="!paged && !store.canAddLine" class="mt-1 text-sheet-sm text-ink-muted">
      An invoice can have up to {{ LIMITS.items }} lines.
    </p>
  </section>
</template>
