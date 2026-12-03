<script setup lang="ts">
import { Users } from '@lucide/vue'
import { nextTick, ref } from 'vue'
import { focusSheetField } from '@/composables/useJumpToField'
import { clientDetails, clientHint, sameDetails, type SavedClient } from '@/domain/clients'
import { isBlankParty } from '@/domain/lines'
import { useClientsStore } from '@/stores/clients'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import SavedListSheet from './SavedListSheet.vue'
import { sheetButtonClass } from './sheetControls'

// Choose client (PLAN.md §4.12), beside the Bill to heading while there are saved
// clients. It opens the list: tapping a client fills in Bill to, undoable when it
// replaces another client; the bin removes one.
const store = useInvoiceStore()
const clients = useClientsStore()
const ui = useUiStore()

const open = ref(false)

async function openList(): Promise<void> {
  // Another tab may have saved or removed a client since this one last looked.
  await clients.load()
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

  <SavedListSheet
    v-model:open="open"
    title="Choose client"
    intro="Tap a client to fill in Bill to. Clients are added here when you save a PDF."
    empty-text="No saved clients left. They come back when you save a PDF for them."
    :entries="clients.clients"
    :name="(client) => client.name"
    :hint="clientHint"
    :remove="(client) => clients.remove(client.id)"
    :restore="clients.restore"
    @choose="choose"
    @close-auto-focus="onCloseAutoFocus"
  />
</template>
