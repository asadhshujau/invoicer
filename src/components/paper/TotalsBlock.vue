<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '@/domain/currency'
import { summaryRows } from '@/domain/summary'
import { useInvoiceStore } from '@/stores/invoice'

// Subtotal down to Total. Every number comes from computeTotals through the store.
const store = useInvoiceStore()
const rows = computed(() => summaryRows(store.invoice, store.totals))
</script>

<template>
  <section aria-label="Totals" class="flex @table:justify-end">
    <dl
      class="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-y-[0.3em] tabular-nums @table:w-[22em]"
      data-testid="totals"
    >
      <!-- A row wraps its dt and dd, so the total's rule runs across both columns. -->
      <div
        v-for="row in rows"
        :key="row.key"
        :data-row="row.key"
        :class="[
          'col-span-2 grid grid-cols-subgrid gap-x-6',
          row.kind === 'total'
            ? 'mt-[0.4em] border-t-2 border-accent pt-[0.5em] text-sheet-lg font-semibold'
            : 'text-ink-muted',
        ]"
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
