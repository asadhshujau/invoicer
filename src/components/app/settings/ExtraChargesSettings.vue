<script setup lang="ts">
import { Plus, Trash2 } from '@lucide/vue'
import { nextTick, useId, useTemplateRef } from 'vue'
import Button from '@/components/ui/Button.vue'
import IconButton from '@/components/ui/IconButton.vue'
import NumberInput from '@/components/ui/NumberInput.vue'
import { hintClass, inputClass, sectionHeadingClass } from '@/components/ui/controlClasses'
import { formatMoney, parseMoney } from '@/domain/currency'
import { LIMITS } from '@/domain/invoice'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'

// Charges without GST (PLAN.md §4.5), such as Green Tax: a label and an amount each,
// added after GST. Removing one offers an undo.
const store = useInvoiceStore()
const ui = useUiStore()

const headingId = useId()
const hintId = useId()
const list = useTemplateRef<HTMLElement>('list')
const addButton = useTemplateRef<InstanceType<typeof Button>>('addButton')

async function focusLabel(id: string): Promise<void> {
  await nextTick()
  list.value?.querySelector<HTMLInputElement>(`[data-charge-id="${id}"] input`)?.focus()
}

function add(): void {
  const id = store.addExtraCharge()
  if (id) void focusLabel(id)
}

function remove(id: string): void {
  const removed = store.removeExtraCharge(id)
  if (!removed) return
  ui.offerUndo('Charge removed', () => {
    store.restoreExtraCharge(removed)
    void focusLabel(removed.charge.id)
  })
  const charges = store.invoice.extraCharges
  const next = charges[Math.min(removed.index, charges.length - 1)]
  if (next) void focusLabel(next.id)
  else (addButton.value?.$el as HTMLElement | undefined)?.focus()
}

function checkAmount(value: number): string | null {
  return value > LIMITS.amountMinor
    ? `Enter an amount up to ${formatMoney(LIMITS.amountMinor, store.invoice.currency)}`
    : null
}
</script>

<template>
  <section :aria-labelledby="headingId" :aria-describedby="hintId">
    <h3 :id="headingId" :class="sectionHeadingClass">Charges without GST</h3>
    <p :id="hintId" class="mb-2 text-sm text-fg-muted">Added after GST, like Green Tax.</p>

    <ol v-if="store.invoice.extraCharges.length" ref="list" class="mb-2 flex flex-col gap-3">
      <li
        v-for="(charge, index) in store.invoice.extraCharges"
        :key="charge.id"
        :data-charge-id="charge.id"
        class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1 gap-y-2"
      >
        <input
          :value="charge.label"
          type="text"
          autocapitalize="sentences"
          autocomplete="off"
          :maxlength="LIMITS.textLength"
          :aria-label="`Charge ${index + 1} name`"
          placeholder="Name, like Green tax"
          :class="[inputClass, 'w-full']"
          @input="
            store.updateExtraCharge(charge.id, {
              label: ($event.target as HTMLInputElement).value,
            })
          "
        />
        <IconButton :label="`Remove charge ${index + 1}`" @click="remove(charge.id)">
          <Trash2 />
        </IconButton>
        <NumberInput
          :model-value="charge.amountMinor"
          :label="`Charge ${index + 1} amount`"
          label-hidden
          :before="store.invoice.currency"
          width="w-36"
          blank-zero
          :placeholder="formatMoney(0, store.invoice.currency)"
          :format="(value) => formatMoney(value, store.invoice.currency)"
          :parse="(text) => parseMoney(text, store.invoice.currency)"
          :validate="checkAmount"
          invalid-message="Enter an amount, like 6 or 150.50"
          @update:model-value="store.updateExtraCharge(charge.id, { amountMinor: $event })"
        />
      </li>
    </ol>

    <Button ref="addButton" :disabled="!store.canAddExtraCharge" @click="add">
      <Plus aria-hidden="true" /> Add charge
    </Button>
    <p v-if="!store.canAddExtraCharge" :class="hintClass">
      An invoice can have up to {{ LIMITS.extraCharges }} of these.
    </p>
  </section>
</template>
