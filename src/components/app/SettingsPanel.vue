<script setup lang="ts">
import { useId } from 'vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import { sectionHeadingClass } from '@/components/ui/controlClasses'
import type { PageSize } from '@/domain/invoice'
import { PAGE_SIZES } from '@/domain/page'
import { useInvoiceStore } from '@/stores/invoice'
import GstChecklist from './GstChecklist.vue'
import AboutSettings from './settings/AboutSettings.vue'
import AppearanceSettings from './settings/AppearanceSettings.vue'
import CurrencySettings from './settings/CurrencySettings.vue'
import DiscountSettings from './settings/DiscountSettings.vue'
import ExtraChargesSettings from './settings/ExtraChargesSettings.vue'
import GstSettings from './settings/GstSettings.vue'
import ServiceChargeSettings from './settings/ServiceChargeSettings.vue'

// The invoice's settings, in the order the totals are worked out, then the page, and last
// a word about the app (where data is kept, and who answers for an invoice). Shown
// in the bottom sheet on phones and tablets and in the side panel on computers.
const store = useInvoiceStore()

const pageSizeOptions = (Object.keys(PAGE_SIZES) as PageSize[]).map((value) => ({
  value,
  label: PAGE_SIZES[value].label,
}))

const pageSizeId = useId()
</script>

<template>
  <div class="flex flex-col gap-7">
    <CurrencySettings />
    <GstSettings />

    <div class="flex flex-col gap-4">
      <DiscountSettings />
      <ServiceChargeSettings />
    </div>

    <ExtraChargesSettings />

    <section>
      <h3 :id="pageSizeId" :class="sectionHeadingClass">Page size</h3>
      <SegmentedControl
        :model-value="store.invoice.appearance.pageSize"
        :options="pageSizeOptions"
        :aria-labelledby="pageSizeId"
        class="w-full"
        @update:model-value="store.setPageSize($event as PageSize)"
      />
    </section>

    <GstChecklist />
    <AppearanceSettings />
    <AboutSettings />
  </div>
</template>
