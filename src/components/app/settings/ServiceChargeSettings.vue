<script setup lang="ts">
import { computed } from 'vue'
import NumberInput from '@/components/ui/NumberInput.vue'
import Switch from '@/components/ui/Switch.vue'
import { LIMITS } from '@/domain/invoice'
import { formatPercent, formatScaled, parsePercent } from '@/domain/money'
import { useInvoiceStore } from '@/stores/invoice'

// Service charge (PLAN.md §4.5): off by default; on, it is 10% of the price after any
// discount, with "Charge GST on service charge" on. That switch only matters with GST.
const store = useInvoiceStore()

const on = computed({
  get: () => store.invoice.serviceCharge !== null,
  set: (value) => store.setServiceChargeOn(value),
})

const gstApplies = computed({
  get: () => store.invoice.serviceCharge?.gstApplies ?? false,
  set: (value) => store.updateServiceCharge({ gstApplies: value }),
})

function checkRate(rate: number): string | null {
  return rate > LIMITS.rateMilliPercent
    ? `Enter a rate from 0 to ${formatPercent(LIMITS.rateMilliPercent)}`
    : null
}
</script>

<template>
  <section>
    <Switch v-model="on" label="Service charge" hint="Added after any discount." />
    <template v-if="store.invoice.serviceCharge">
      <NumberInput
        class="mt-2"
        :model-value="store.invoice.serviceCharge.rateMilliPercent"
        label="Service charge rate"
        after="%"
        :format="(value) => formatScaled(value, 3, 0)"
        :parse="parsePercent"
        :validate="checkRate"
        invalid-message="Enter a rate, like 10 or 12.5"
        @update:model-value="store.updateServiceCharge({ rateMilliPercent: $event })"
      />
      <Switch
        v-if="store.invoice.gst"
        v-model="gstApplies"
        class="mt-2"
        label="Charge GST on service charge"
        hint="Off: GST is worked out on the price alone."
      />
    </template>
  </section>
</template>
