<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import NumberInput from '@/components/ui/NumberInput.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import Switch from '@/components/ui/Switch.vue'
import { hintClass, sectionHeadingClass } from '@/components/ui/controlClasses'
import {
  canShowReportingEquivalent,
  CURRENCIES,
  CURRENCY_CODES,
  formatExchangeRate,
  parseExchangeRate,
  REPORTING_CURRENCY,
} from '@/domain/currency'
import type { CurrencyCode } from '@/domain/invoice'
import { LIMITS } from '@/domain/invoice'
import { useInvoiceStore } from '@/stores/invoice'

// Currency, and for a foreign-currency invoice "Show MVR equivalent" with a typed-in
// exchange rate (PLAN.md §4.5, D4). The app never looks a rate up.
const store = useInvoiceStore()

const options = CURRENCY_CODES.map((code) => ({
  value: code,
  label: code,
  title: CURRENCIES[code].name,
}))

const offersEquivalent = computed(() => canShowReportingEquivalent(store.invoice.currency))
// Switched on, it waits for a rate: until one is typed there is nothing to store.
const waitingForRate = ref(false)
watch(
  () => store.invoice.id,
  () => (waitingForRate.value = false),
)
const equivalentOn = computed({
  get: () => store.invoice.mvrPerUsdE4 !== null || waitingForRate.value,
  set: (on) => {
    waitingForRate.value = on
    if (!on) store.setExchangeRate(null)
  },
})

function checkRate(rateE4: number): string | null {
  return rateE4 > LIMITS.mvrPerUsdE4
    ? `Enter a rate up to ${formatExchangeRate(LIMITS.mvrPerUsdE4)}`
    : null
}

function commitRate(rateE4: number): void {
  store.setExchangeRate(rateE4 === 0 ? null : rateE4)
}

const headingId = useId()
</script>

<template>
  <section>
    <h3 :id="headingId" :class="sectionHeadingClass">Currency</h3>
    <SegmentedControl
      :model-value="store.invoice.currency"
      :options="options"
      :aria-labelledby="headingId"
      class="w-full"
      @update:model-value="store.setCurrency($event as CurrencyCode)"
    />
    <p :class="hintClass">Switching currency doesn’t convert the amounts.</p>

    <div v-if="offersEquivalent" class="mt-3">
      <Switch
        v-model="equivalentOn"
        :label="`Show ${REPORTING_CURRENCY} equivalent`"
        :hint="`GST and the total in ${REPORTING_CURRENCY}, at a rate you type in.`"
      />
      <NumberInput
        v-if="equivalentOn"
        class="mt-2"
        :model-value="store.invoice.mvrPerUsdE4 ?? 0"
        label="Exchange rate"
        :before="`1 ${store.invoice.currency} =`"
        :after="REPORTING_CURRENCY"
        placeholder="15.42"
        blank-zero
        :format="formatExchangeRate"
        :parse="parseExchangeRate"
        :validate="checkRate"
        invalid-message="Enter a rate, like 15.42"
        @update:model-value="commitRate"
      />
    </div>
  </section>
</template>
