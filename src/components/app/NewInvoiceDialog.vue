<script setup lang="ts">
import { computed, reactive, useId, watch } from 'vue'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { useSwapUndo } from '@/composables/useSwapUndo'
import { useInvoicesStore } from '@/stores/invoices'
import { useInvoiceStore, type NewInvoiceChoice } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'

// New (PLAN.md §4.8): starts the next invoice, with Keep my business details ticked and
// Keep client details unticked. The open invoice is saved and stays in the list
// (§4.14); the undo opens it again and deletes the new one.
const store = useInvoiceStore()
const invoices = useInvoicesStore()
const ui = useUiStore()
const { offerSwapUndo, showNotSaved } = useSwapUndo()

const DEFAULT_CHOICE: NewInvoiceChoice = { keepDetails: true, keepClient: false }
const choice = reactive<NewInvoiceChoice>({ ...DEFAULT_CHOICE })
// Back to the defaults every time, whatever was chosen last.
watch(
  () => ui.newInvoiceDialogOpen,
  (open) => {
    if (!open) return
    Object.assign(choice, DEFAULT_CHOICE)
    // Another tab may have started an invoice since: its number is taken.
    void invoices.load()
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
    hint: 'For another invoice to the same client: their name, address, TIN and contact details.',
    hintId: useId(),
    testId: 'keep-client',
  },
] as const

const cleared = computed(() => (choice.keepClient ? 'The lines' : 'The client, lines'))

async function start(): Promise<void> {
  ui.newInvoiceDialogOpen = false
  const replaced = await store.startNewInvoice({ ...choice }, invoices.nextNumber)
  if (replaced) offerSwapUndo('New invoice started', replaced)
  else showNotSaved('a new invoice wasn’t started')
}
</script>

<template>
  <Dialog v-model:open="ui.newInvoiceDialogOpen" title="Start a new invoice?">
    <template #description>
      The new invoice is numbered
      <!-- Kept on one line: a number like INV-0008 would otherwise break at its hyphen. -->
      <span class="whitespace-nowrap">{{ invoices.nextNumber }}</span>. {{ cleared }}, payments and
      notes start empty. This invoice stays in Invoices.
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
    <template #actions>
      <Button @click="ui.newInvoiceDialogOpen = false">Cancel</Button>
      <Button variant="primary" @click="start">Start new invoice</Button>
    </template>
  </Dialog>
</template>
