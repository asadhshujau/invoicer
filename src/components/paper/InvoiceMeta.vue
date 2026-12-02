<script setup lang="ts">
import { useId } from 'vue'
import EditableDate from '@/components/fields/EditableDate.vue'
import EditableSelect from '@/components/fields/EditableSelect.vue'
import EditableText from '@/components/fields/EditableText.vue'
import { PAYMENT_TERMS } from '@/domain/dates'
import type { PaymentTerms } from '@/domain/invoice'
import { useInvoiceStore } from '@/stores/invoice'

// The document title and the invoice's own details: number, dates, terms, reference.
const store = useInvoiceStore()

const termOptions = (Object.keys(PAYMENT_TERMS) as PaymentTerms[]).map((value) => ({
  value,
  label: PAYMENT_TERMS[value].label,
}))

const ids = {
  number: useId(),
  issueDate: useId(),
  terms: useId(),
  dueDate: useId(),
  reference: useId(),
}

const labelClass = 'text-sheet-sm text-ink-muted'
// text-align-last reaches inside the select, which ignores text-align.
const valueClass = '@table:justify-end @table:text-right @table:[text-align-last:right]'
</script>

<template>
  <section aria-label="Invoice details" class="flex flex-col gap-3 @table:items-end">
    <EditableText
      :model-value="store.invoice.title"
      label="Document title"
      placeholder="Title"
      autocapitalize="characters"
      class="text-sheet-title leading-tight font-semibold tracking-wide text-accent @table:text-right"
      @update:model-value="store.updateDetails({ title: $event })"
    />

    <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-0.5 @table:w-[17em]">
      <label :for="ids.number" :class="labelClass">Invoice no.</label>
      <EditableText
        :id="ids.number"
        :model-value="store.invoice.number"
        placeholder="INV-0001"
        autocapitalize="characters"
        spellcheck="false"
        :class="valueClass"
        @update:model-value="store.updateDetails({ number: $event })"
      />

      <label :for="ids.issueDate" :class="labelClass">Date</label>
      <EditableDate
        :id="ids.issueDate"
        :model-value="store.invoice.issueDate"
        label="Invoice date"
        :class="valueClass"
        @update:model-value="$event && store.setIssueDate($event)"
      />

      <label :for="ids.terms" :class="labelClass">Terms</label>
      <EditableSelect
        :id="ids.terms"
        :model-value="store.invoice.paymentTerms"
        :options="termOptions"
        label="Payment terms"
        :class="valueClass"
        @update:model-value="store.setPaymentTerms($event)"
      />

      <label :for="ids.dueDate" :class="labelClass">Due</label>
      <EditableDate
        :id="ids.dueDate"
        :model-value="store.invoice.dueDate"
        label="Due date"
        placeholder="Add due date"
        clearable
        :class="valueClass"
        @update:model-value="store.setDueDate($event)"
      />

      <label :for="ids.reference" :class="labelClass">Reference</label>
      <EditableText
        :id="ids.reference"
        :model-value="store.invoice.reference"
        placeholder="PO number (optional)"
        :class="valueClass"
        @update:model-value="store.updateDetails({ reference: $event })"
      />
    </div>
  </section>
</template>
