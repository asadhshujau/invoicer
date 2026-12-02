<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '@/domain/currency'
import { equivalentSummary, summaryRows } from '@/domain/summary'
import { useInvoiceStore } from '@/stores/invoice'
import PaidStamp from './PaidStamp.vue'

// Subtotal down to Total, then Amount paid and Balance due once there is a payment.
// Every number comes from computeTotals through the store. The PAID stamp shows exactly
// when the invoice is paid: in a wide sheet beside the totals and within their height,
// so it never changes where a page breaks; in a narrow one, above them.
const store = useInvoiceStore()
const rows = computed(() => summaryRows(store.invoice, store.totals))
const paid = computed(() => store.totals.status === 'paid')
// A USD invoice's GST and total in MVR, at the rate typed in (PLAN.md §4.5).
const equivalent = computed(() => equivalentSummary(store.invoice, store.totals))

const ROW_CLASSES = {
  amount: 'text-ink-muted',
  deduction: 'text-ink-muted',
  total: [
    'mt-[0.4em] border-t-2 border-accent pt-[0.5em] text-sheet-lg font-semibold',
    // Modern: a band of the accent colour, its padding taken back so the figures line up.
    'tpl-modern:-mx-[0.6em] tpl-modern:rounded-[0.3em] tpl-modern:border-t-0 tpl-modern:bg-accent tpl-modern:px-[0.6em] tpl-modern:py-[0.4em] tpl-modern:text-on-accent',
    'tpl-minimal:border-t tpl-minimal:border-ink tpl-minimal:[&>dd]:text-accent',
  ].join(' '),
  balance: 'font-semibold',
} as const
</script>

<template>
  <section
    aria-label="Totals"
    class="relative flex flex-col items-center gap-4 @table:flex-row @table:justify-end"
  >
    <PaidStamp
      v-if="paid"
      :date="store.totals.paidOn"
      class="@table:absolute @table:top-[0.75em] @table:left-[10%]"
    />
    <div class="w-full @table:w-[22em]">
      <dl
        class="grid grid-cols-[minmax(0,1fr)_auto] gap-y-[0.3em] tabular-nums"
        data-testid="totals"
      >
        <!-- A row wraps its dt and dd, so the total's rule runs across both columns. -->
        <div
          v-for="row in rows"
          :key="row.key"
          :data-row="row.key"
          :class="['col-span-2 grid grid-cols-subgrid gap-x-6', ROW_CLASSES[row.kind]]"
        >
          <dt>{{ row.label }}</dt>
          <dd :class="['text-right', row.kind !== 'total' && 'text-ink']">
            <template v-if="row.kind === 'deduction'">−</template
            >{{ formatMoney(row.amountMinor, store.invoice.currency) }}
          </dd>
        </div>
      </dl>
      <div
        v-if="equivalent"
        class="mt-[0.75em] border-t border-rule pt-[0.5em] text-sheet-sm text-ink-muted tabular-nums"
        data-testid="equivalent"
      >
        <p>{{ equivalent.rate }}</p>
        <dl class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6">
          <template v-for="row in equivalent.rows" :key="row.key">
            <dt>{{ row.label }}</dt>
            <dd class="text-right text-ink">
              {{ formatMoney(row.amountMinor, equivalent.currency) }}
            </dd>
          </template>
        </dl>
      </div>
    </div>
  </section>
</template>
