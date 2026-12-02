<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '@/domain/currency'
import { summaryRows } from '@/domain/summary'
import { useInvoiceStore } from '@/stores/invoice'
import PaidStamp from './PaidStamp.vue'

// Subtotal down to Total, then Amount paid and Balance due once there is a payment.
// Every number comes from computeTotals through the store. The PAID stamp shows exactly
// when the invoice is paid: in a wide sheet beside the totals and within their height,
// so it never changes where a page breaks; in a narrow one, above them.
const store = useInvoiceStore()
const rows = computed(() => summaryRows(store.invoice, store.totals))
const paid = computed(() => store.totals.status === 'paid')

const ROW_CLASSES = {
  amount: 'text-ink-muted',
  deduction: 'text-ink-muted',
  total: 'mt-[0.4em] border-t-2 border-accent pt-[0.5em] text-sheet-lg font-semibold',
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
    <dl
      class="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-y-[0.3em] tabular-nums @table:w-[22em]"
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
  </section>
</template>
