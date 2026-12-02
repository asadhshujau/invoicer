<script setup lang="ts">
import { formatMoney, parseMoney } from '@/domain/currency'
import type { CurrencyCode } from '@/domain/invoice'
import { LIMITS } from '@/domain/invoice'
import EditableNumber from './EditableNumber.vue'

// An amount in minor units, shown in the invoice's currency. Never above LIMITS; a
// `validate` from the parent can narrow that further (for example, a line's amount).
const props = defineProps<{
  modelValue: number
  currency: CurrencyCode
  validate?: (amountMinor: number) => string | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: number]
  message: [message: string | null]
}>()

function check(amountMinor: number): string | null {
  if (amountMinor > LIMITS.amountMinor) {
    return `Enter an amount up to ${formatMoney(LIMITS.amountMinor, props.currency)}`
  }
  return props.validate?.(amountMinor) ?? null
}
</script>

<template>
  <EditableNumber
    :model-value="modelValue"
    :format="(value) => formatMoney(value, currency)"
    :parse="(text) => parseMoney(text, currency)"
    :validate="check"
    :placeholder="formatMoney(0, currency)"
    blank-zero
    @update:model-value="emit('update:modelValue', $event)"
    @message="emit('message', $event)"
  />
</template>
