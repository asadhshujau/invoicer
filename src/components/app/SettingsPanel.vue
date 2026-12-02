<script setup lang="ts">
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from 'reka-ui'
import { computed, useId } from 'vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import { useNumericText } from '@/composables/useNumericText'
import { CURRENCIES, CURRENCY_CODES } from '@/domain/currency'
import { GST_PRESETS } from '@/domain/gst'
import type { CurrencyCode, GstPreset, PageSize } from '@/domain/invoice'
import { LIMITS } from '@/domain/invoice'
import { formatPercent, formatScaled, parsePercent } from '@/domain/money'
import { PAGE_SIZES } from '@/domain/page'
import { useInvoiceStore } from '@/stores/invoice'

// The invoice's settings: currency, GST and page size. Shown in the bottom sheet on phones and in
// the side panel on computers. More sections join in Phase 8.
const store = useInvoiceStore()

const currencyOptions = CURRENCY_CODES.map((code) => ({
  value: code,
  label: code,
  title: CURRENCIES[code].name,
}))

const pageSizeOptions = (Object.keys(PAGE_SIZES) as PageSize[]).map((value) => ({
  value,
  label: PAGE_SIZES[value].label,
}))

type GstChoice = GstPreset | 'none'

function presetLabel(preset: GstPreset): string {
  const rate = GST_PRESETS[preset].rateMilliPercent
  return rate === null ? 'Custom rate' : `${formatPercent(rate)} ${GST_PRESETS[preset].label}`
}

const gstOptions: { value: GstChoice; label: string; hint: string }[] = [
  { value: 'general', label: presetLabel('general'), hint: 'The usual rate' },
  { value: 'tourism', label: presetLabel('tourism'), hint: 'Tourism sector' },
  { value: 'custom', label: presetLabel('custom'), hint: 'Type in any rate' },
  { value: 'none', label: 'No GST', hint: 'The title becomes INVOICE and GST rows are hidden' },
]

const gstChoice = computed<GstChoice>(() => store.invoice.gst?.preset ?? 'none')

function onGstChoice(value: unknown): void {
  const choice = gstOptions.find((option) => option.value === value)?.value
  if (choice) store.setGst(choice === 'none' ? null : choice)
}

const rate = useNumericText({
  value: () => store.invoice.gst?.rateMilliPercent ?? 0,
  format: (value) => formatScaled(value, 3, 0),
  parse: parsePercent,
  validate: (value) =>
    value > LIMITS.rateMilliPercent
      ? `Enter a rate from 0 to ${formatPercent(LIMITS.rateMilliPercent)}`
      : null,
  invalidMessage: 'Enter a rate, like 12 or 12.5',
  commit: (value) => store.setGstRate(value),
})

const ids = {
  currency: useId(),
  pageSize: useId(),
  gst: useId(),
  rate: useId(),
  rateMessage: useId(),
}

const sectionHeading = 'mb-2 text-sm font-semibold'
const hint = 'mt-2 text-sm text-fg-muted'
</script>

<template>
  <div class="flex flex-col gap-7">
    <section>
      <h3 :id="ids.currency" :class="sectionHeading">Currency</h3>
      <SegmentedControl
        :model-value="store.invoice.currency"
        :options="currencyOptions"
        :aria-labelledby="ids.currency"
        class="w-full"
        @update:model-value="store.setCurrency($event as CurrencyCode)"
      />
      <p :class="hint">Switching currency doesn’t convert the amounts.</p>
    </section>

    <section>
      <h3 :id="ids.gst" :class="sectionHeading">GST</h3>
      <RadioGroupRoot
        :model-value="gstChoice"
        :aria-labelledby="ids.gst"
        class="flex flex-col gap-1"
        @update:model-value="onGstChoice"
      >
        <RadioGroupItem
          v-for="option in gstOptions"
          :key="option.value"
          :value="option.value"
          class="group flex min-h-touch w-full items-start gap-3 rounded-control px-3 py-2.5 text-left transition-colors outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus data-[state=checked]:bg-surface-muted"
        >
          <span
            class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 border-border-strong group-data-[state=checked]:border-primary"
            aria-hidden="true"
          >
            <RadioGroupIndicator class="size-2.5 rounded-full bg-primary" />
          </span>
          <span>
            <span class="block text-sm font-medium">{{ option.label }}</span>
            <span class="block text-sm text-fg-muted">{{ option.hint }}</span>
          </span>
        </RadioGroupItem>
      </RadioGroupRoot>

      <div v-if="store.invoice.gst?.preset === 'custom'" class="mt-3 pl-11">
        <label :for="ids.rate" class="block text-sm font-medium">Rate</label>
        <div class="mt-1 flex items-center gap-2">
          <input
            :id="ids.rate"
            :value="rate.text.value"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            :aria-invalid="rate.message.value ? 'true' : undefined"
            :aria-describedby="rate.message.value ? ids.rateMessage : undefined"
            class="h-touch w-24 rounded-control border border-border-strong bg-surface px-3 text-right text-base tabular-nums outline-none focus:ring-2 focus:ring-focus aria-invalid:border-danger pointer-fine:h-9"
            @input="rate.onInput(($event.target as HTMLInputElement).value)"
            @focus="rate.onFocus"
            @blur="rate.onBlur"
          />
          <span class="text-sm text-fg-muted" aria-hidden="true">%</span>
        </div>
        <p v-if="rate.message.value" :id="ids.rateMessage" class="mt-1 text-sm text-danger">
          {{ rate.message.value }}
        </p>
      </div>

      <p :class="hint">Prices are entered without GST; it is added in the totals.</p>
    </section>

    <section>
      <h3 :id="ids.pageSize" :class="sectionHeading">Page size</h3>
      <SegmentedControl
        :model-value="store.invoice.appearance.pageSize"
        :options="pageSizeOptions"
        :aria-labelledby="ids.pageSize"
        class="w-full"
        @update:model-value="store.setPageSize($event as PageSize)"
      />
    </section>
  </div>
</template>
