<script setup lang="ts">
import { Trash2, Users } from '@lucide/vue'
import { nextTick, ref, useTemplateRef } from 'vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import Button from '@/components/ui/Button.vue'
import IconButton from '@/components/ui/IconButton.vue'
import { focusSheetField } from '@/composables/useJumpToField'
import { clientDetails, clientHint, sameDetails, type SavedClient } from '@/domain/clients'
import { isBlankParty } from '@/domain/lines'
import { useClientsStore } from '@/stores/clients'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import { sheetButtonClass } from './sheetControls'

// Choose client (PLAN.md §4.12), beside the Bill to heading while there are saved
// clients. It opens the list: tapping a client fills in Bill to, undoable when it
// replaces another client; the bin removes one. Toasts sit under an open sheet, so a
// removal's Undo is offered in the list itself, in the removed client's place, until
// the list closes.
const store = useInvoiceStore()
const clients = useClientsStore()
const ui = useUiStore()

interface Row {
  client: SavedClient
  removed: boolean
}

const open = ref(false)
const rows = ref<Row[]>([])
const list = useTemplateRef<HTMLElement>('list')

async function openList(): Promise<void> {
  // Another tab may have saved or removed a client since this one last looked.
  await clients.load()
  rows.value = clients.clients.map((client) => ({ client, removed: false }))
  open.value = true
}

function choose(client: SavedClient): void {
  const current = clientDetails(store.invoice.to)
  const replacing = !isBlankParty(store.invoice.to) && !sameDetails(current, client)
  const previous = store.fillClient(client)
  open.value = false
  if (replacing) {
    ui.offerUndo(`Bill to changed to ${client.name}`, () => store.fillClient(previous))
  } else {
    ui.announce(`Bill to filled in with ${client.name}`)
  }
}

async function focusRow(index: number, control: 'choose' | 'undo'): Promise<void> {
  await nextTick()
  list.value
    ?.querySelector<HTMLElement>(`[data-row="${index}"] [data-control="${control}"]`)
    ?.focus()
}

async function remove(row: Row, index: number): Promise<void> {
  await clients.remove(row.client.id)
  row.removed = true
  ui.announce(`${row.client.name} removed`)
  await focusRow(index, 'undo')
}

async function undo(row: Row, index: number): Promise<void> {
  await clients.restore(row.client)
  row.removed = false
  await focusRow(index, 'choose')
}

// With every client removed, the button that opened the list is gone too: focus goes to
// the client's name instead.
async function onCloseAutoFocus(event: Event): Promise<void> {
  if (clients.clients.length > 0) return
  event.preventDefault()
  await nextTick()
  focusSheetField('to.name')
}
</script>

<template>
  <button
    v-if="clients.clients.length > 0 || open"
    type="button"
    :class="[sheetButtonClass, '-mr-2 print:hidden']"
    aria-haspopup="dialog"
    data-testid="choose-client"
    @click="openList"
  >
    <Users aria-hidden="true" /> Choose client
  </button>

  <BottomSheet
    v-model:open="open"
    title="Choose client"
    description="Tap a client to fill in Bill to. Clients are added here when you save a PDF."
    @close-auto-focus="onCloseAutoFocus"
  >
    <p class="text-sm text-fg-muted">
      Tap a client to fill in Bill to. Clients are added here when you save a PDF.
    </p>
    <ul ref="list" class="mt-3 divide-y divide-border" aria-label="Saved clients">
      <li
        v-for="(row, index) in rows"
        :key="row.client.id"
        class="flex min-h-16 items-center gap-1 py-1"
        :data-row="index"
      >
        <template v-if="!row.removed">
          <button
            type="button"
            class="flex min-h-touch min-w-0 flex-1 flex-col items-start justify-center rounded-control px-2 py-1.5 text-left outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus"
            data-control="choose"
            @click="choose(row.client)"
          >
            <span class="w-full truncate font-medium">{{ row.client.name }}</span>
            <span
              v-if="clientHint(row.client)"
              class="w-full truncate text-sm text-fg-muted"
              v-text="clientHint(row.client)"
            ></span>
          </button>
          <IconButton :label="`Remove ${row.client.name}`" @click="remove(row, index)">
            <Trash2 />
          </IconButton>
        </template>
        <template v-else>
          <p class="min-w-0 flex-1 truncate px-2 text-sm text-fg-muted">
            {{ row.client.name }} removed
          </p>
          <Button variant="ghost" data-control="undo" @click="undo(row, index)">Undo</Button>
        </template>
      </li>
    </ul>
    <p v-if="rows.every((row) => row.removed)" class="mt-3 text-sm text-fg-muted">
      No saved clients left. They come back when you save a PDF for them.
    </p>
  </BottomSheet>
</template>
