<script setup lang="ts">
import { computed, reactive, useId, watch } from 'vue'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { useBackup } from '@/composables/useBackup'
import { useInvoiceStore, type NewInvoiceChoice } from '@/stores/invoice'
import { NEW_INVOICE_UNDO_MS, useUiStore } from '@/stores/ui'

// New (PLAN.md §4.8): confirms clearing the invoice, with Keep my business details ticked
// and Keep client details unticked, then offers an undo that puts the previous invoice
// back in full. The previous record is deleted from storage once that offer has ended.
// A link saves a backup of the invoice first, for keeping a copy.
const store = useInvoiceStore()
const ui = useUiStore()
const { downloadBackup } = useBackup()

const DEFAULT_CHOICE: NewInvoiceChoice = { keepDetails: true, keepClient: false }
const choice = reactive<NewInvoiceChoice>({ ...DEFAULT_CHOICE })
// Back to the defaults every time, whatever was chosen last.
watch(
  () => ui.newInvoiceDialogOpen,
  (open) => {
    if (open) Object.assign(choice, DEFAULT_CHOICE)
  },
)

const options = [
  {
    key: 'keepDetails',
    label: 'Keep my business details',
    hint: 'Your name, address, TIN, contact details and logo, plus payment details, terms and settings.',
    hintId: useId(),
    testId: 'keep-details',
  },
  {
    key: 'keepClient',
    label: 'Keep client details',
    hint: 'For another invoice to the same client: their name, address, TIN, contact details and logo.',
    hintId: useId(),
    testId: 'keep-client',
  },
] as const

const cleared = computed(() => (choice.keepClient ? 'The lines' : 'The client, lines'))

function start(): void {
  const replaced = store.startNewInvoice({ ...choice })
  ui.newInvoiceDialogOpen = false
  ui.offerUndo('New invoice started', () => void store.undoNewInvoice(replaced), {
    durationMs: NEW_INVOICE_UNDO_MS,
    onExpire: () => void store.discardPreviousInvoice(replaced),
  })
}
</script>

<template>
  <Dialog v-model:open="ui.newInvoiceDialogOpen" title="Start a new invoice?">
    <template #description>
      {{ cleared }}, payments and notes are cleared, and the new invoice is numbered
      <!-- Kept on one line: a number like INV-0008 would otherwise break at its hyphen. -->
      <span class="whitespace-nowrap">{{ store.nextNumber }}</span>. You can undo this for a few
      seconds.
    </template>
    <label
      v-for="option in options"
      :key="option.key"
      class="flex min-h-touch cursor-pointer items-start gap-3 py-2"
    >
      <input
        v-model="choice[option.key]"
        type="checkbox"
        class="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        :aria-describedby="option.hintId"
        :data-testid="option.testId"
      />
      <span class="flex flex-col gap-0.5 text-sm">
        <span class="font-medium">{{ option.label }}</span>
        <span :id="option.hintId" class="text-fg-muted">{{ option.hint }}</span>
      </span>
    </label>
    <button
      type="button"
      class="self-start rounded-control text-sm font-medium text-primary underline underline-offset-2 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-focus"
      @click="downloadBackup"
    >
      Download a backup first
    </button>
    <template #actions>
      <Button @click="ui.newInvoiceDialogOpen = false">Cancel</Button>
      <Button variant="primary" @click="start">Start new invoice</Button>
    </template>
  </Dialog>
</template>
