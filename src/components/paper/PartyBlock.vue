<script setup lang="ts">
import { computed, useId } from 'vue'
import EditableMultiline from '@/components/fields/EditableMultiline.vue'
import EditableText from '@/components/fields/EditableText.vue'
import { useIsPaged } from '@/composables/useSheetMode'
import { useInvoiceStore, type PartySide } from '@/stores/invoice'
import LogoSlot from './LogoSlot.vue'

// The seller ("From"), with their logo on top, or the client ("Bill to"). In the
// paged view a party with nothing filled in is left out, and so is an empty TIN.
// A template that places the seller's logo elsewhere (Minimal) passes `with-logo="false"`.
const props = withDefaults(defineProps<{ side: PartySide; withLogo?: boolean }>(), {
  withLogo: true,
})

const store = useInvoiceStore()
const party = computed(() => store.invoice[props.side])
const paged = useIsPaged()
const hasContent = computed(() => {
  const { logoAssetId, ...text } = party.value
  return logoAssetId !== null || Object.values(text).some((value) => value.trim() !== '')
})

const WORDING = {
  from: { heading: 'From', name: 'Your business name', owner: 'Your' },
  to: { heading: 'Bill to', name: 'Client name', owner: 'Client' },
} as const
const words = computed(() => WORDING[props.side])

const headingId = useId()
const tinId = useId()
</script>

<template>
  <section v-if="!paged || hasContent" :aria-labelledby="headingId" class="flex flex-col">
    <LogoSlot v-if="side === 'from' && withLogo" class="mb-3" />
    <h2
      :id="headingId"
      class="mb-1 text-sheet-xs font-medium tracking-[0.12em] text-ink-muted uppercase"
    >
      {{ words.heading }}
    </h2>

    <EditableText
      :model-value="party.name"
      :label="words.name"
      :placeholder="words.name"
      autocapitalize="words"
      :autocomplete="side === 'from' ? 'organization' : 'off'"
      :data-checklist="`${side}.name`"
      class="text-sheet-lg font-semibold"
      @update:model-value="store.updateParty(side, { name: $event })"
    />
    <EditableMultiline
      :model-value="party.address"
      :label="`${words.owner} address`"
      placeholder="Address"
      autocapitalize="words"
      autocomplete="off"
      :data-checklist="`${side}.address`"
      @update:model-value="store.updateParty(side, { address: $event })"
    />
    <div v-if="!paged || party.tin.trim()" class="flex items-center gap-[0.5em]">
      <label :for="tinId" class="shrink-0 text-sheet-sm text-ink-muted">TIN</label>
      <EditableText
        :id="tinId"
        :model-value="party.tin"
        :label="`${words.owner} TIN`"
        placeholder="Add TIN"
        autocapitalize="characters"
        autocomplete="off"
        spellcheck="false"
        :data-checklist="`${side}.tin`"
        @update:model-value="store.updateParty(side, { tin: $event })"
      />
    </div>
    <EditableText
      :model-value="party.email"
      :label="`${words.owner} email`"
      placeholder="Email"
      type="email"
      inputmode="email"
      :autocomplete="side === 'from' ? 'email' : 'off'"
      spellcheck="false"
      @update:model-value="store.updateParty(side, { email: $event })"
    />
    <EditableText
      :model-value="party.phone"
      :label="`${words.owner} phone`"
      placeholder="Phone"
      type="tel"
      inputmode="tel"
      :autocomplete="side === 'from' ? 'tel' : 'off'"
      @update:model-value="store.updateParty(side, { phone: $event })"
    />
  </section>
</template>
