<script setup lang="ts">
import { RadioGroupIndicator, RadioGroupItem, RadioGroupRoot } from 'reka-ui'
import { computed, useId } from 'vue'
import NumberInput from '@/components/ui/NumberInput.vue'
import { hintClass, sectionHeadingClass } from '@/components/ui/controlClasses'
import { GST_PRESETS } from '@/domain/gst'
import type { GstPreset } from '@/domain/invoice'
import { LIMITS } from '@/domain/invoice'
import { formatPercent, formatScaled, parsePercent } from '@/domain/money'
import { useInvoiceStore } from '@/stores/invoice'

// GST (PLAN.md §4.5): the general rate (the default), tourism, a custom rate, or No GST.
const store = useInvoiceStore()

type GstChoice = GstPreset | 'none'

function presetLabel(preset: GstPreset): string {
  const rate = GST_PRESETS[preset].rateMilliPercent
  return rate === null ? 'Custom rate' : `${formatPercent(rate)} ${GST_PRESETS[preset].label}`
}

const options: { value: GstChoice; label: string; hint: string }[] = [
  { value: 'general', label: presetLabel('general'), hint: 'The usual rate' },
  { value: 'tourism', label: presetLabel('tourism'), hint: 'Tourism sector' },
  { value: 'custom', label: presetLabel('custom'), hint: 'Type in any rate' },
  { value: 'none', label: 'No GST', hint: 'The title becomes INVOICE and GST rows are hidden' },
]

const choice = computed<GstChoice>(() => store.invoice.gst?.preset ?? 'none')

function onChoice(value: unknown): void {
  const picked = options.find((option) => option.value === value)?.value
  if (picked) store.setGst(picked === 'none' ? null : picked)
}

function checkRate(rate: number): string | null {
  return rate > LIMITS.rateMilliPercent
    ? `Enter a rate from 0 to ${formatPercent(LIMITS.rateMilliPercent)}`
    : null
}

const headingId = useId()
</script>

<template>
  <section>
    <h3 :id="headingId" :class="sectionHeadingClass">GST</h3>
    <RadioGroupRoot
      :model-value="choice"
      :aria-labelledby="headingId"
      class="flex flex-col gap-1"
      @update:model-value="onChoice"
    >
      <RadioGroupItem
        v-for="option in options"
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

    <NumberInput
      v-if="store.invoice.gst?.preset === 'custom'"
      class="mt-3 pl-11"
      :model-value="store.invoice.gst.rateMilliPercent"
      label="Rate"
      after="%"
      :format="(value) => formatScaled(value, 3, 0)"
      :parse="parsePercent"
      :validate="checkRate"
      invalid-message="Enter a rate, like 12 or 12.5"
      @update:model-value="store.setGstRate($event)"
    />

    <p :class="hintClass">Prices are entered without GST; it is added in the totals.</p>
  </section>
</template>
