<script setup lang="ts">
import { Copy, Ellipsis, FilePlus, Trash2 } from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'
import { watch } from 'vue'
import SavedListSheet from '@/components/paper/SavedListSheet.vue'
import Button from '@/components/ui/Button.vue'
import IconButton from '@/components/ui/IconButton.vue'
import { menuItemClass } from '@/components/ui/controlClasses'
import { useSwapUndo } from '@/composables/useSwapUndo'
import { formatMoneyWithCode } from '@/domain/currency'
import { formatDate } from '@/domain/dates'
import { summaryMatches, type InvoiceStatus, type InvoiceSummary } from '@/domain/invoiceList'
import { useInvoicesStore } from '@/stores/invoices'
import { useInvoiceStore, type DeletedInvoice } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'

// Invoices (PLAN.md §4.14): every invoice kept in this browser, newest first. Tapping one
// opens it, the open one saved first. Each has a menu to duplicate it (the copy opens,
// with an undo) or delete it (undone in its place, like the saved lists). New invoice is
// here too.
const ui = useUiStore()
const store = useInvoiceStore()
const invoices = useInvoicesStore()
const { offerSwapUndo, showNotSaved } = useSwapUndo()

/** Invoices deleted since the list opened, for their undo. */
const deleted = new Map<string, DeletedInvoice>()

watch(
  () => ui.invoicesSheetOpen,
  (open) => {
    if (open) return
    deleted.clear()
    void invoices.load()
  },
)

const STATUS: Partial<Record<InvoiceStatus, { label: string; class: string }>> = {
  paid: { label: 'Paid', class: 'text-success' },
  overdue: { label: 'Overdue', class: 'text-danger' },
  partlyPaid: { label: 'Part paid', class: 'text-fg-muted' },
}

const name = (summary: InvoiceSummary) => summary.number || 'No number'
// The date first, so a long client name is what gets cut short.
const hint = (summary: InvoiceSummary) =>
  `${formatDate(summary.issueDate)} · ${summary.client || 'No client'}`
const isOpen = (summary: InvoiceSummary) => summary.id === store.invoice.id

function problem(title: string, message: string): void {
  ui.backupDialog = { kind: 'problem', title, message }
}

async function choose(summary: InvoiceSummary): Promise<void> {
  if (isOpen(summary)) {
    ui.invoicesSheetOpen = false
    return
  }
  const result = await store.openInvoice(summary.id)
  ui.invoicesSheetOpen = false
  if (result === 'ok') ui.announce(`${name(summary)} opened`)
  else if (result === 'notSaved') showNotSaved(`${name(summary)} wasn’t opened`)
  else problem('Can’t open that invoice', 'It couldn’t be read. Reload the page and try again.')
}

async function duplicate(summary: InvoiceSummary): Promise<void> {
  ui.invoicesSheetOpen = false
  const result = await store.duplicateInvoice(summary.id, invoices.nextNumber)
  if (result === 'notSaved') showNotSaved(`${name(summary)} wasn’t copied`)
  else if (result === 'unreadable') {
    problem('Can’t copy that invoice', 'It couldn’t be read. Reload the page and try again.')
  } else {
    offerSwapUndo(`Copied ${name(summary)} as ${store.invoice.number || 'a new invoice'}`, result)
  }
}

async function remove(summary: InvoiceSummary): Promise<void> {
  // The open invoice gives way to the newest one left, or to a blank one if none is.
  const openId = isOpen(summary)
    ? (invoices.summaries.find((other) => other.id !== summary.id && !deleted.has(other.id))?.id ??
      null)
    : null
  const result = await store.deleteInvoice(summary.id, { openId, number: invoices.nextNumber })
  if (!result) throw new Error('The invoice was not deleted')
  deleted.set(summary.id, result)
}

async function restore(summary: InvoiceSummary): Promise<void> {
  const removed = deleted.get(summary.id)
  if (!removed) return
  deleted.delete(summary.id)
  const result = await store.restoreInvoice(removed)
  if (result !== 'ok') {
    problem(
      'Not all saved',
      result === 'storageFull'
        ? 'The invoice is back, but couldn’t be saved in full because this device is low on storage. Free up some space, or it may be missing next time.'
        : 'The invoice is back, but couldn’t be saved in full. It may be missing next time.',
    )
  }
}

function startNew(): void {
  ui.invoicesSheetOpen = false
  ui.newInvoiceDialogOpen = true
}
</script>

<template>
  <SavedListSheet
    v-model:open="ui.invoicesSheetOpen"
    title="Invoices"
    intro="Every invoice you make is kept in this browser. Tap one to open it."
    empty-text="Every invoice is deleted. A blank one is open."
    removed-word="deleted"
    :entries="invoices.summaries"
    :name="name"
    :hint="hint"
    :is-current="isOpen"
    :remove="remove"
    :restore="restore"
    :search="{ label: 'Search invoices', matches: summaryMatches }"
    @choose="choose"
  >
    <div class="mt-3 flex flex-col items-start gap-2">
      <Button @click="startNew"><FilePlus aria-hidden="true" /> New invoice</Button>
      <p v-if="!store.canPersist" class="text-sm text-fg-muted">
        This browser isn’t saving, so only the open invoice is here.
      </p>
      <p v-else-if="invoices.unreadable > 0" class="text-sm text-fg-muted">
        {{
          invoices.unreadable === 1
            ? 'One saved invoice can’t be read here, so it isn’t listed. It is kept as it is.'
            : `${invoices.unreadable} saved invoices can’t be read here, so they aren’t listed. They are kept as they are.`
        }}
      </p>
    </div>

    <template #aside="{ entry }">
      <span class="flex shrink-0 flex-col items-end gap-1">
        <span class="text-sm tabular-nums">
          {{ formatMoneyWithCode(entry.totalMinor, entry.currency) }}
        </span>
        <span
          v-if="isOpen(entry)"
          class="rounded-full border border-current px-2 text-xs font-medium text-primary"
        >
          Open
        </span>
        <span
          v-else-if="STATUS[entry.status]"
          :class="[
            'rounded-full border border-current px-2 text-xs font-medium',
            STATUS[entry.status]?.class,
          ]"
        >
          {{ STATUS[entry.status]?.label }}
        </span>
      </span>
    </template>

    <template #controls="{ entry, remove: deleteEntry }">
      <DropdownMenuRoot :modal="false">
        <DropdownMenuTrigger as-child>
          <IconButton :label="`Actions, ${name(entry)}`"><Ellipsis /></IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuPortal>
          <DropdownMenuContent
            align="end"
            :side-offset="4"
            class="z-50 min-w-44 rounded-card border border-border bg-surface p-1 text-fg shadow-pop motion-safe:data-[state=open]:animate-pop-in"
          >
            <DropdownMenuItem :class="menuItemClass" @select="duplicate(entry)">
              <Copy aria-hidden="true" /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem :class="[menuItemClass, 'text-danger']" @select="deleteEntry">
              <Trash2 aria-hidden="true" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenuPortal>
      </DropdownMenuRoot>
    </template>
  </SavedListSheet>
</template>
