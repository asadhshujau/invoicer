<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { useInvoiceStore } from '@/stores/invoice'
import { NEW_INVOICE_UNDO_MS, useUiStore } from '@/stores/ui'

// New (PLAN.md §4.8): confirms clearing the invoice, with Keep my business details ticked
// by default, then offers an undo that puts the previous invoice back in full. The
// previous record is deleted from storage once that offer has ended.
const store = useInvoiceStore()
const ui = useUiStore()
const hintId = useId()

const keepDetails = ref(true)
// Ticked again every time, whatever was chosen last.
watch(
  () => ui.newInvoiceDialogOpen,
  (open) => {
    if (open) keepDetails.value = true
  },
)

const description = computed(
  () =>
    `The client, lines, payments and notes are cleared, and the new invoice is numbered ${store.nextNumber}. You can undo this for a few seconds.`,
)

function start(): void {
  const replaced = store.startNewInvoice(keepDetails.value)
  ui.newInvoiceDialogOpen = false
  ui.offerUndo('New invoice started', () => void store.undoNewInvoice(replaced), {
    durationMs: NEW_INVOICE_UNDO_MS,
    onExpire: () => void store.discardPreviousInvoice(replaced),
  })
}
</script>

<template>
  <Dialog
    v-model:open="ui.newInvoiceDialogOpen"
    title="Start a new invoice?"
    :description="description"
  >
    <label class="flex min-h-touch cursor-pointer items-start gap-3 py-2">
      <input
        v-model="keepDetails"
        type="checkbox"
        class="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        :aria-describedby="hintId"
        data-testid="keep-details"
      />
      <span class="flex flex-col gap-0.5 text-sm">
        <span class="font-medium">Keep my business details</span>
        <span :id="hintId" class="text-fg-muted">
          Your name, address, TIN, contact details and logo, plus payment details, terms and
          settings.
        </span>
      </span>
    </label>
    <template #actions>
      <Button @click="ui.newInvoiceDialogOpen = false">Cancel</Button>
      <Button variant="primary" @click="start">Start new invoice</Button>
    </template>
  </Dialog>
</template>
