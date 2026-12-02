<script setup lang="ts">
import { Circle, CircleCheck, HandCoins, Undo2 } from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'
import { computed } from 'vue'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'

// Mark as paid (PLAN.md §4.6): records one payment for whatever is still owed, dated
// today. Once the invoice is settled the button shows Paid; pressing it offers Mark as
// unpaid, which takes that payment back (undoable). `compact` is the phone's bottom-bar
// form, so three actions fit at 360 px: "Paid" under an empty circle that fills with a
// tick once paid, like a checkbox. Its accessible name, "Mark as paid", contains the
// visible word, so speech input can still say what it sees.
withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })

const store = useInvoiceStore()
const ui = useUiStore()

const paid = computed(() => store.totals.status === 'paid')
// Nothing to mark while nothing is owed (a blank invoice), or with no room for a payment.
const canMarkPaid = computed(
  () => store.ready && store.totals.balanceDueMinor > 0 && store.canAddPayment,
)

function markPaid(): void {
  store.markAsPaid()
}

function markUnpaid(): void {
  const removed = store.markAsUnpaid()
  if (removed.length) ui.offerUndo('Marked as unpaid', () => store.restorePayments(removed))
}

const fullClass =
  'inline-flex h-touch items-center justify-center gap-2 rounded-control px-4 text-sm font-medium whitespace-nowrap transition-colors pointer-fine:h-9 pointer-fine:px-3 [&_svg]:size-[1.125rem] [&_svg]:shrink-0'
const compactClass =
  'inline-flex min-h-touch min-w-touch flex-col items-center justify-center gap-0.5 rounded-control px-1.5 py-1 text-xs font-medium whitespace-nowrap [&_svg]:size-5'
const sharedClass =
  'outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50'
const unpaidTone = 'border border-border-strong bg-surface text-fg hover:bg-surface-muted'
const compactUnpaidTone = 'text-fg-muted hover:bg-surface-muted hover:text-fg'
const compactPaidTone = 'text-success hover:bg-surface-muted data-[state=open]:bg-surface-muted'
const paidTone =
  'border border-success bg-surface text-success hover:bg-surface-muted data-[state=open]:bg-surface-muted'

const itemClass =
  'flex min-h-touch cursor-default items-center gap-3 rounded-[0.5rem] px-3 text-sm outline-none select-none pointer-fine:min-h-9 data-[disabled]:opacity-50 data-[highlighted]:bg-surface-muted [&_svg]:size-4'
</script>

<template>
  <button
    v-if="!paid"
    type="button"
    :class="[
      compact ? compactClass : fullClass,
      sharedClass,
      compact ? compactUnpaidTone : unpaidTone,
    ]"
    :disabled="!canMarkPaid"
    :aria-label="compact ? 'Mark as paid' : undefined"
    data-testid="paid-button"
    @click="markPaid"
  >
    <Circle v-if="compact" aria-hidden="true" />
    <HandCoins v-else aria-hidden="true" />
    {{ compact ? 'Paid' : 'Mark as paid' }}
  </button>

  <DropdownMenuRoot v-else :modal="false">
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        :class="[
          compact ? compactClass : fullClass,
          sharedClass,
          compact ? compactPaidTone : paidTone,
        ]"
        data-testid="paid-button"
      >
        <CircleCheck aria-hidden="true" />
        Paid
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        align="end"
        side="top"
        :side-offset="6"
        class="z-40 max-w-72 min-w-52 rounded-card border border-border bg-surface p-1 text-fg shadow-pop motion-safe:data-[state=open]:animate-pop-in"
      >
        <DropdownMenuItem v-if="store.canMarkUnpaid" :class="itemClass" @select="markUnpaid">
          <Undo2 aria-hidden="true" /> Mark as unpaid
        </DropdownMenuItem>
        <DropdownMenuLabel v-else class="px-3 py-2 text-sm text-fg-muted">
          Paid by the payments recorded on the invoice. Delete or change one to mark it unpaid.
        </DropdownMenuLabel>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
