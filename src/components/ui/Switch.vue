<script setup lang="ts">
import { SwitchRoot, SwitchThumb } from 'reka-ui'
import { useId } from 'vue'

// An on/off setting: its label (and an optional hint) on the left, the switch on the
// right. The label toggles it too. The switch's touch area is 44 px tall.
defineProps<{ label: string; hint?: string }>()
const model = defineModel<boolean>({ required: true })

const id = useId()
const hintId = useId()
</script>

<template>
  <div class="flex min-h-touch items-center justify-between gap-4 py-1">
    <!-- The hint is outside the label, so it describes the switch rather than naming it. -->
    <div class="flex flex-col text-sm">
      <label :for="id" class="cursor-pointer font-medium">{{ label }}</label>
      <span v-if="hint" :id="hintId" class="text-fg-muted">{{ hint }}</span>
    </div>
    <SwitchRoot
      :id="id"
      v-model="model"
      :aria-describedby="hint ? hintId : undefined"
      class="relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full bg-fg-muted transition-colors outline-none before:absolute before:-inset-x-1 before:-inset-y-2.5 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface data-[state=checked]:bg-primary"
    >
      <SwitchThumb
        class="block size-5 translate-x-0.5 rounded-full bg-surface shadow-sm transition-transform data-[state=checked]:translate-x-[1.125rem] motion-reduce:transition-none"
      />
    </SwitchRoot>
  </div>
</template>
