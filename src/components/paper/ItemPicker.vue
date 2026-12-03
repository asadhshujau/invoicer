<script setup lang="ts">
import { ListPlus } from '@lucide/vue'
import { computed, ref } from 'vue'
import { focusLine } from '@/composables/useJumpToField'
import { formatMoneyWithCode } from '@/domain/currency'
import { isBlankLine } from '@/domain/lines'
import { itemHint, itemMatches, type SavedItem } from '@/domain/savedItems'
import { useInvoiceStore } from '@/stores/invoice'
import { useSavedItemsStore } from '@/stores/savedItems'
import { useUiStore } from '@/stores/ui'
import SavedListSheet from './SavedListSheet.vue'

// Add saved item (PLAN.md §4.13), beside Add line while there are saved items. It opens
// the list: tapping an item adds it as a line, filling in an empty last line, and focus
// goes to that line's quantity; the bin removes one.
defineProps<{ buttonClass: string }>()

const store = useInvoiceStore()
const items = useSavedItemsStore()
const ui = useUiStore()

const open = ref(false)
/** The line just added, focused once the list has closed. */
let added: string | null = null

const canAdd = computed(() => {
  const last = store.invoice.items.at(-1)
  return store.canAddLine || (last !== undefined && isBlankLine(last))
})

async function openList(): Promise<void> {
  // Another tab may have saved or removed an item since this one last looked.
  await items.load()
  open.value = true
}

function choose(item: SavedItem): void {
  added = store.addSavedItem(item)
  open.value = false
  if (added) ui.announce(`${item.description} added`)
}

function onCloseAutoFocus(event: Event): void {
  const id = added
  added = null
  if (id === null) return
  event.preventDefault()
  void focusLine(id, 'quantity')
}
</script>

<template>
  <button
    v-if="items.items.length > 0 || open"
    type="button"
    :class="buttonClass"
    :disabled="!canAdd"
    aria-haspopup="dialog"
    @click="openList"
  >
    <ListPlus class="size-[1.1em]" aria-hidden="true" />
    Add saved item
  </button>

  <SavedListSheet
    v-model:open="open"
    title="Add saved item"
    intro="Tap an item to add it as a line. Items are added here when you save a PDF."
    empty-text="No saved items left. They come back when you save a PDF with them."
    :entries="items.items"
    :name="(item) => item.description"
    :hint="itemHint"
    :remove="(item) => items.remove(item.id)"
    :restore="items.restore"
    :search="{ label: 'Search saved items', matches: itemMatches }"
    @choose="choose"
    @close-auto-focus="onCloseAutoFocus"
  >
    <template #aside="{ entry }">
      <span class="shrink-0 text-sm text-fg-muted tabular-nums">
        {{ formatMoneyWithCode(entry.unitPriceMinor, entry.currency) }}
      </span>
    </template>
  </SavedListSheet>
</template>
