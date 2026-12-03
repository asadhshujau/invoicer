<script setup lang="ts">
import { ArrowDown, ArrowUp, Copy, Ellipsis, GripVertical, Trash2 } from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'
import { computed, ref, useId } from 'vue'
import EditableMoney from '@/components/fields/EditableMoney.vue'
import EditableMultiline from '@/components/fields/EditableMultiline.vue'
import EditableNumber from '@/components/fields/EditableNumber.vue'
import EditableSelect from '@/components/fields/EditableSelect.vue'
import EditableText from '@/components/fields/EditableText.vue'
import IconButton from '@/components/ui/IconButton.vue'
import { menuKbdClass as kbdClass, menuItemClass } from '@/components/ui/controlClasses'
import { formatMoney } from '@/domain/currency'
import { GST_TREATMENTS } from '@/domain/gst'
import type { GstTreatment, LineItem } from '@/domain/invoice'
import { LIMITS } from '@/domain/invoice'
import { lineFitsLimits } from '@/domain/lines'
import { formatQuantity, parseQuantity } from '@/domain/money'
import { useIsPaged } from '@/composables/useSheetMode'
import { shortcutLabel } from '@/composables/useShortcuts'
import { useInvoiceStore } from '@/stores/invoice'

// One line item. A card in a narrow sheet (a phone), a table row in a wide one; the
// switch is a container query on the sheet, so it never depends on the screen.
// In the paged view: no menu, no grip, no labels, and the GST treatment only as a tag on
// a line that is not standard.
// The grip is for dragging with a pointer or finger only; the keyboard moves a line with
// Alt+↑/↓ or the row menu, which is also the way for a screen reader.
const props = defineProps<{
  item: LineItem
  /** Position on the invoice, from 1, used in accessible names. */
  number: number
  amountMinor: number
  isLast: boolean
  canMoveUp: boolean
  canMoveDown: boolean
}>()

const emit = defineEmits<{
  /** Enter was pressed in the last line: add one after it. */
  addAfter: []
  duplicate: []
  remove: []
  move: [by: -1 | 1]
}>()

const store = useInvoiceStore()
const paged = useIsPaged()
const showsGst = computed(
  () => store.invoice.gst !== null && (!paged || props.item.gstTreatment !== 'standard'),
)
// A card has the grip at its right edge, under the row menu, so the description keeps the
// card's width on a narrow phone. A table row reaches into the sheet's margin and keeps
// its grip there, at the row's start, so the columns line up with the headings; the
// row's rule starts where its fields do. The grip has to be inside the row's box:
// SortableJS reads a pointer left of the rows as "move to the top".
const rowClass = paged
  ? "grid grid-cols-[4.75em_minmax(0,1fr)_auto] items-start gap-x-3 rounded-[0.5em] border border-rule p-3 [grid-template-areas:'desc_desc_menu'_'details_details_details'_'qty_price_price'_'gst_gst_amount'] @table:grid-cols-(--items-cols) @table:rounded-none @table:border-0 @table:border-b @table:px-0 @table:py-[0.4em]"
  : "group/row relative grid grid-cols-[4.75em_minmax(0,1fr)_auto] items-start gap-x-3 rounded-[0.5em] border border-rule bg-paper p-3 [grid-template-areas:'desc_desc_menu'_'details_details_grip'_'qty_price_price'_'gst_gst_amount'] @table:grid-cols-(--items-cols) @table:-ml-8 @table:rounded-none @table:border-0 @table:py-[0.4em] @table:pr-0 @table:pl-8 @table:after:absolute @table:after:right-0 @table:after:bottom-0 @table:after:left-8 @table:after:border-b @table:after:border-rule @table:after:content-[''] @table:touch-edit:-ml-11 @table:touch-edit:pl-11 @table:touch-edit:after:left-11 [&.sortable-chosen]:z-10 [&.sortable-drag]:rounded-[0.5em] [&.sortable-drag]:opacity-100! [&.sortable-drag]:shadow-pop [&.sortable-ghost]:opacity-40"
// Written out in full so Tailwind finds both; the paged table has no menu column.
const tableAreas = paged
  ? "@table:[grid-template-areas:'desc_qty_price_amount'_'details_._._.'_'gst_._._.']"
  : "@table:[grid-template-areas:'desc_qty_price_amount_menu'_'details_._._._.'_'gst_._._._.']"
const currency = computed(() => store.invoice.currency)
const keys = {
  up: shortcutLabel('moveLineUp'),
  down: shortcutLabel('moveLineDown'),
  remove: shortcutLabel('deleteLine'),
}

const treatmentOptions = (Object.keys(GST_TREATMENTS) as GstTreatment[]).map((value) => ({
  value,
  label: GST_TREATMENTS[value].label,
}))

const ids = { quantity: useId(), price: useId(), messages: useId() }
const quantityMessage = ref<string | null>(null)
const priceMessage = ref<string | null>(null)
// Quantity and price can both say the line is too large; say it once.
const messages = computed(() => [
  ...new Set([quantityMessage.value, priceMessage.value].filter((m): m is string => m !== null)),
])

function tooLarge(): string {
  return `This line would come to more than ${formatMoney(LIMITS.amountMinor, currency.value)}. Use a smaller quantity or price.`
}

function checkQuantity(quantityMilli: number): string | null {
  if (quantityMilli > LIMITS.quantityMilli) {
    return `Enter a quantity up to ${formatQuantity(LIMITS.quantityMilli)}`
  }
  return lineFitsLimits(quantityMilli, props.item.unitPriceMinor) ? null : tooLarge()
}

function checkPrice(unitPriceMinor: number): string | null {
  return lineFitsLimits(props.item.quantityMilli, unitPriceMinor) ? null : tooLarge()
}

function update(patch: Partial<Omit<LineItem, 'id'>>): void {
  store.updateLine(props.item.id, patch)
}

function onEnter(event: KeyboardEvent): void {
  // Enter that confirms an input method's composition is not a request for a new line.
  if (event.isComposing || !props.isLast) return
  event.preventDefault()
  emit('addAfter')
}
</script>

<template>
  <li :data-line-id="item.id" :class="[rowClass, tableAreas]">
    <span
      v-if="!paged"
      aria-hidden="true"
      data-drag-handle
      title="Drag to move"
      :class="[
        '-mr-1 flex h-touch w-8 cursor-grab touch-manipulation items-center justify-center justify-self-end rounded-[0.25em] text-ink-muted [grid-area:grip] hover:bg-sheet-field hover:text-ink active:cursor-grabbing pointer-fine:h-[1.75em] pointer-fine:w-[1.25em] [&_svg]:size-[1.1em]',
        // In a table row: in the margin, beside the description, shown on hover or focus.
        '@table:absolute @table:top-[0.4em] @table:left-0 @table:mr-0 @table:justify-self-auto @table:opacity-0 @table:[grid-area:auto] @table:group-focus-within/row:opacity-100 @table:group-hover/row:opacity-100 @table:in-[.sortable-chosen]:opacity-100 touch-edit:w-touch touch-edit:opacity-100!',
      ]"
    >
      <GripVertical />
    </span>
    <EditableText
      :model-value="item.description"
      :label="`Description, line ${number}`"
      placeholder="Description"
      autocapitalize="sentences"
      data-field="description"
      :data-checklist="number === 1 ? 'items' : undefined"
      class="[grid-area:desc]"
      @update:model-value="update({ description: $event })"
      @keydown.enter="onEnter"
    />

    <EditableMultiline
      :model-value="item.details"
      :label="`Details, line ${number}`"
      placeholder="Details (optional)"
      autocapitalize="sentences"
      class="text-sheet-sm text-ink-muted [grid-area:details] touch-edit:text-base"
      @update:model-value="update({ details: $event })"
    />

    <div class="mt-2 [grid-area:qty] @table:mt-0">
      <label v-if="!paged" :for="ids.quantity" class="text-sheet-xs text-ink-muted @table:sr-only">
        Quantity
      </label>
      <EditableNumber
        :id="ids.quantity"
        :model-value="item.quantityMilli"
        :format="formatQuantity"
        :parse="parseQuantity"
        :validate="checkQuantity"
        invalid-message="Enter a quantity, like 2 or 1.5"
        :label="`Quantity, line ${number}`"
        placeholder="0"
        data-field="quantity"
        :show-message="false"
        :describedby="ids.messages"
        class="@table:text-right touch-edit:bg-sheet-field"
        @update:model-value="update({ quantityMilli: $event })"
        @message="quantityMessage = $event"
        @keydown.enter="onEnter"
      />
    </div>

    <div class="mt-2 [grid-area:price] @table:mt-0">
      <label v-if="!paged" :for="ids.price" class="text-sheet-xs text-ink-muted @table:sr-only">
        Unit price
      </label>
      <EditableMoney
        :id="ids.price"
        :model-value="item.unitPriceMinor"
        :currency="currency"
        :validate="checkPrice"
        :label="`Unit price, line ${number}`"
        :show-message="false"
        :describedby="ids.messages"
        class="@table:text-right touch-edit:bg-sheet-field"
        @update:model-value="update({ unitPriceMinor: $event })"
        @message="priceMessage = $event"
        @keydown.enter="onEnter"
      />
    </div>

    <div v-if="showsGst" class="mt-2 flex items-center [grid-area:gst] @table:mt-0">
      <EditableSelect
        :model-value="item.gstTreatment"
        :options="treatmentOptions"
        :label="`GST, line ${number}`"
        fit
        :class="[
          'text-sheet-xs touch-edit:text-base',
          item.gstTreatment === 'standard' ? 'text-ink-muted' : 'font-medium text-accent',
        ]"
        @update:model-value="update({ gstTreatment: $event })"
      />
    </div>

    <p
      class="mt-2 flex items-center justify-end py-[0.1em] font-medium tabular-nums [grid-area:amount] @table:mt-0 @table:font-normal touch-edit:min-h-touch"
    >
      <span class="sr-only">Amount, line {{ number }}: </span>
      {{ formatMoney(amountMinor, currency) }}
    </p>

    <div
      v-if="!paged"
      class="-mt-1 -mr-1 flex justify-end [grid-area:menu] @table:mt-0 @table:mr-0 @table:items-start"
    >
      <DropdownMenuRoot :modal="false">
        <DropdownMenuTrigger as-child>
          <IconButton
            :label="`Actions, line ${number}`"
            data-row-menu
            tone="sheet"
            class="@table:opacity-0 @table:group-focus-within/row:opacity-100 @table:group-hover/row:opacity-100 @table:data-[state=open]:opacity-100 touch-edit:opacity-100!"
          >
            <Ellipsis />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuPortal>
          <DropdownMenuContent
            align="end"
            :side-offset="4"
            class="z-40 min-w-48 rounded-card border border-border bg-surface p-1 text-fg shadow-pop motion-safe:data-[state=open]:animate-pop-in"
          >
            <DropdownMenuItem
              :class="menuItemClass"
              :disabled="!canMoveUp"
              @select="emit('move', -1)"
            >
              <ArrowUp aria-hidden="true" /> Move up
              <kbd :class="kbdClass">{{ keys.up }}</kbd>
            </DropdownMenuItem>
            <DropdownMenuItem
              :class="menuItemClass"
              :disabled="!canMoveDown"
              @select="emit('move', 1)"
            >
              <ArrowDown aria-hidden="true" /> Move down
              <kbd :class="kbdClass">{{ keys.down }}</kbd>
            </DropdownMenuItem>
            <DropdownMenuItem
              :class="menuItemClass"
              :disabled="!store.canAddLine"
              @select="emit('duplicate')"
            >
              <Copy aria-hidden="true" /> Duplicate line
            </DropdownMenuItem>
            <DropdownMenuItem :class="[menuItemClass, 'text-danger']" @select="emit('remove')">
              <Trash2 aria-hidden="true" /> Delete line
              <kbd :class="kbdClass">{{ keys.remove }}</kbd>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenuPortal>
      </DropdownMenuRoot>
    </div>

    <div
      v-if="!paged && messages.length"
      :id="ids.messages"
      class="col-span-full mt-1 text-sheet-sm leading-snug text-sheet-danger"
    >
      <p v-for="message in messages" :key="message">{{ message }}</p>
    </div>
  </li>
</template>
