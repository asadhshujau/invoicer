<script setup lang="ts">
import { useId } from 'vue'
import EditableMultiline from '@/components/fields/EditableMultiline.vue'
import { useInvoiceStore, type DetailsPatch } from '@/stores/invoice'

// Notes, payment details and terms at the foot of the invoice.
const store = useInvoiceStore()

const FIELDS = [
  { key: 'notes', heading: 'Notes', placeholder: 'A note for your client', wide: false },
  {
    key: 'paymentDetails',
    heading: 'Payment details',
    placeholder: 'Bank name and account number',
    wide: false,
  },
  { key: 'terms', heading: 'Terms', placeholder: 'Terms and conditions', wide: true },
] as const

const ids = Object.fromEntries(FIELDS.map((field) => [field.key, useId()]))

function update(key: (typeof FIELDS)[number]['key'], value: string): void {
  const patch: DetailsPatch = { [key]: value }
  store.updateDetails(patch)
}
</script>

<template>
  <div class="grid gap-x-10 gap-y-5 @table:grid-cols-2">
    <div v-for="field in FIELDS" :key="field.key" :class="{ '@table:col-span-2': field.wide }">
      <label
        :for="ids[field.key]"
        class="mb-0.5 block text-sheet-xs font-medium tracking-[0.12em] text-ink-muted uppercase"
      >
        {{ field.heading }}
      </label>
      <EditableMultiline
        :id="ids[field.key]"
        :model-value="store.invoice[field.key]"
        :placeholder="field.placeholder"
        autocapitalize="sentences"
        class="text-sheet-sm pointer-coarse:text-base"
        @update:model-value="update(field.key, $event)"
      />
    </div>
  </div>
</template>
