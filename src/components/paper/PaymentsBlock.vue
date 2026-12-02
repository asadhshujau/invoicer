<script setup lang="ts">
import { Plus, Trash2 } from '@lucide/vue'
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import EditableDate from '@/components/fields/EditableDate.vue'
import EditableMoney from '@/components/fields/EditableMoney.vue'
import EditableText from '@/components/fields/EditableText.vue'
import IconButton from '@/components/ui/IconButton.vue'
import { useIsPaged } from '@/composables/useSheetMode'
import { formatMoney } from '@/domain/currency'
import { LIMITS } from '@/domain/invoice'
import { exceedsBalance, PAYMENT_STATUS_LABELS } from '@/domain/payments'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'

// Payments (PLAN.md §4.6), under the totals: each with a date, an amount and an optional
// note. A payment larger than what was still owed is flagged beside it. In the paged
// view the payments are listed as text, and the block is left out when there are none.
const store = useInvoiceStore()
const ui = useUiStore()
const paged = useIsPaged()

const headingId = useId()
const section = useTemplateRef<HTMLElement>('section')
const recordButton = useTemplateRef<HTMLButtonElement>('recordButton')
const currency = computed(() => store.invoice.currency)

/** For each payment: what was still owed without it, when it pays more than that. */
const excess = computed(() => {
  const { totalMinor, paidMinor } = store.totals
  return new Map(
    store.invoice.payments.map((payment) => {
      const others = paidMinor - payment.amountMinor
      const owed = Math.max(0, totalMinor - others)
      return [payment.id, exceedsBalance(payment.amountMinor, totalMinor, others) ? owed : null]
    }),
  )
})

/** On the page, only payments with an amount: one just recorded means nothing yet. */
const shown = computed(() =>
  paged
    ? store.invoice.payments.filter((payment) => payment.amountMinor > 0)
    : store.invoice.payments,
)

const status = computed(() => PAYMENT_STATUS_LABELS[store.totals.status])

async function focusAmount(id: string): Promise<void> {
  await nextTick()
  section.value
    ?.querySelector<HTMLInputElement>(`[data-payment-id="${id}"] [data-field="amount"]`)
    ?.focus()
}

function record(): void {
  const id = store.addPayment()
  if (id) void focusAmount(id)
}

function remove(id: string): void {
  const index = store.invoice.payments.findIndex((payment) => payment.id === id)
  const removed = store.removePayment(id)
  if (!removed) return
  ui.offerUndo('Payment deleted', () => {
    store.restorePayments([removed])
    void focusAmount(removed.payment.id)
  })
  // Focus moves to the payment that took its place, or to Record payment.
  const next = store.invoice.payments[Math.min(index, store.invoice.payments.length - 1)]
  if (next) void focusAmount(next.id)
  else recordButton.value?.focus()
}

const rowClass =
  "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 rounded-[0.5em] border border-rule p-3 [grid-template-areas:'date_remove'_'amount_amount'_'note_note'_'flag_flag'] @table:rounded-none @table:border-0 @table:border-b @table:px-0 @table:py-[0.3em]"
// Written out in full so Tailwind finds both; the paged view has no delete column.
const tableClass = paged
  ? "@table:grid-cols-[8em_minmax(0,1fr)_9em] @table:[grid-template-areas:'date_note_amount']"
  : "@table:grid-cols-[8em_minmax(0,1fr)_9em_2.75rem] @table:[grid-template-areas:'date_note_amount_remove'_'flag_flag_flag_flag']"

const headingClass = 'text-sheet-xs font-medium tracking-[0.12em] text-ink-muted uppercase'
</script>

<template>
  <section
    v-if="!paged || shown.length > 0"
    ref="section"
    :aria-labelledby="headingId"
    class="flex flex-col"
  >
    <div v-if="shown.length > 0" class="mb-1 flex items-baseline gap-3">
      <h2 :id="headingId" :class="headingClass">Payments</h2>
      <span
        v-if="!paged"
        class="font-sans text-sheet-xs text-ink-muted"
        data-testid="payment-status"
      >
        {{ status }}
      </span>
    </div>
    <h2 v-else :id="headingId" class="sr-only">Payments</h2>

    <ol class="flex flex-col gap-3 @table:gap-0">
      <li
        v-for="(payment, index) in shown"
        :key="payment.id"
        :data-payment-id="payment.id"
        :class="[rowClass, tableClass]"
      >
        <EditableDate
          :model-value="payment.date"
          :label="`Payment ${index + 1} date`"
          class="[grid-area:date]"
          @update:model-value="$event && store.updatePayment(payment.id, { date: $event })"
        />
        <EditableText
          :model-value="payment.note"
          :label="`Payment ${index + 1} note`"
          placeholder="Note, like Bank transfer"
          autocapitalize="sentences"
          class="text-ink-muted [grid-area:note]"
          @update:model-value="store.updatePayment(payment.id, { note: $event })"
        />
        <EditableMoney
          :model-value="payment.amountMinor"
          :currency="currency"
          :label="`Payment ${index + 1} amount`"
          data-field="amount"
          class="[grid-area:amount] @table:text-right touch-edit:bg-sheet-field"
          @update:model-value="store.updatePayment(payment.id, { amountMinor: $event })"
        />
        <div v-if="!paged" class="-mt-1 -mr-1 flex justify-end [grid-area:remove] @table:m-0">
          <IconButton
            :label="`Delete payment ${index + 1}`"
            tone="sheet"
            @click="remove(payment.id)"
          >
            <Trash2 />
          </IconButton>
        </div>
        <p
          v-if="!paged && excess.get(payment.id) !== null"
          aria-live="polite"
          class="mt-1 text-sheet-sm leading-snug text-sheet-danger [grid-area:flag]"
        >
          More than the {{ formatMoney(excess.get(payment.id) ?? 0, currency) }} still owed.
        </p>
      </li>
    </ol>

    <template v-if="!paged">
      <button
        ref="recordButton"
        type="button"
        :disabled="!store.canAddPayment"
        class="mt-2 -ml-[0.3em] inline-flex min-h-touch items-center gap-[0.4em] self-start rounded-[0.25em] px-[0.3em] font-medium text-accent outline-none hover:ring-1 hover:ring-sheet-hover focus-visible:ring-2 focus-visible:ring-sheet-focus disabled:opacity-50 pointer-fine:min-h-0 pointer-fine:py-[0.2em]"
        @click="record"
      >
        <Plus class="size-[1.1em]" aria-hidden="true" />
        Record payment
      </button>
      <p v-if="!store.canAddPayment" class="mt-1 text-sheet-sm text-ink-muted">
        An invoice can have up to {{ LIMITS.payments }} payments.
      </p>
    </template>
  </section>
</template>
