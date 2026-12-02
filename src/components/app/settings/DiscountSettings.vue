<script setup lang="ts">
import { computed } from 'vue'
import NumberInput from '@/components/ui/NumberInput.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import Switch from '@/components/ui/Switch.vue'
import { formatMoney, parseMoney } from '@/domain/currency'
import type { Discount } from '@/domain/invoice'
import { LIMITS } from '@/domain/invoice'
import { formatPercent, formatScaled, parsePercent } from '@/domain/money'
import { useInvoiceStore } from '@/stores/invoice'

// One discount for the whole invoice (PLAN.md D3), a percentage or a fixed amount, taken
// off before service charge and GST.
const store = useInvoiceStore()

const on = computed({
  get: () => store.invoice.discount !== null,
  set: (value) => store.setDiscountKind(value ? 'percent' : null),
})

const kinds = [
  { value: 'percent', label: 'Percentage' },
  { value: 'fixed', label: 'Amount' },
] as const

const currency = computed(() => store.invoice.currency)

/** A fixed discount larger than the subtotal takes off the subtotal, and no more. */
const capped = computed(() => {
  const discount = store.invoice.discount
  return discount?.kind === 'fixed' && discount.value > store.totals.discountMinor
})

function checkPercent(value: number): string | null {
  return value > LIMITS.rateMilliPercent
    ? `Enter a percentage from 0 to ${formatPercent(LIMITS.rateMilliPercent)}`
    : null
}

function checkAmount(value: number): string | null {
  return value > LIMITS.amountMinor
    ? `Enter an amount up to ${formatMoney(LIMITS.amountMinor, currency.value)}`
    : null
}
</script>

<template>
  <section>
    <Switch v-model="on" label="Discount" hint="Taken off before service charge and GST." />
    <div v-if="store.invoice.discount" class="mt-2 flex flex-col gap-3">
      <SegmentedControl
        :model-value="store.invoice.discount.kind"
        :options="kinds"
        aria-label="Discount type"
        class="w-full"
        @update:model-value="store.setDiscountKind($event as Discount['kind'])"
      />
      <!-- Keyed by kind: the text typed for one kind means nothing for the other. -->
      <NumberInput
        v-if="store.invoice.discount.kind === 'percent'"
        key="percent"
        :model-value="store.invoice.discount.value"
        label="Discount percentage"
        after="%"
        blank-zero
        placeholder="0"
        :format="(value) => formatScaled(value, 3, 0)"
        :parse="parsePercent"
        :validate="checkPercent"
        invalid-message="Enter a percentage, like 10 or 12.5"
        @update:model-value="store.setDiscountValue($event)"
      />
      <NumberInput
        v-else
        key="fixed"
        :model-value="store.invoice.discount.value"
        label="Discount amount"
        :before="currency"
        width="w-36"
        blank-zero
        :placeholder="formatMoney(0, currency)"
        :format="(value) => formatMoney(value, currency)"
        :parse="(text) => parseMoney(text, currency)"
        :validate="checkAmount"
        invalid-message="Enter an amount, like 250 or 1,200.50"
        @update:model-value="store.setDiscountValue($event)"
      />
      <p v-if="capped" class="text-sm text-fg-muted">
        That’s more than the subtotal, so only
        {{ formatMoney(store.totals.discountMinor, currency) }} is taken off.
      </p>
    </div>
  </section>
</template>
