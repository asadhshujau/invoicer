<script setup lang="ts">
import { ToastAction, ToastDescription, ToastRoot } from 'reka-ui'
import { computed } from 'vue'
import type { AppUpdate } from '@/composables/useAppUpdate'
import { useInvoiceStore } from '@/stores/invoice'

// "A new version is ready · Update now" (PLAN.md §4.9). Stays until taken: the app never
// reloads by itself. Shown inside UndoToast's provider, so the two stack.
const props = defineProps<{ update: AppUpdate }>()
const store = useInvoiceStore()

const message = computed(() => {
  const { offer, busy, saveFailed } = props.update
  if (saveFailed.value)
    return 'Your latest changes couldn’t be saved, so the update is waiting. Try again in a moment.'
  if (busy.value) return offer.value === 'reload' ? 'Reloading…' : 'Updating…'
  if (offer.value === 'reload')
    return 'Invoicer was updated in another tab. Reload to keep working with the new version.'
  if (store.storageIssue === 'unavailable')
    return 'A new version of Invoicer is ready. Updating reloads the page, and this browser isn’t saving, so this invoice will be cleared.'
  return 'A new version of Invoicer is ready.'
})

const label = computed(() => {
  if (props.update.saveFailed.value) return 'Try again'
  return props.update.offer.value === 'reload' ? 'Reload' : 'Update now'
})

const shown = computed(() => props.update.offer.value !== 'none' && !props.update.dismissed.value)

function onOpenChange(open: boolean): void {
  if (!open) props.update.dismiss()
}
</script>

<template>
  <ToastRoot
    v-if="shown"
    :open="true"
    :duration="Infinity"
    type="background"
    class="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-card bg-fg py-2 pr-2 pl-4 text-surface shadow-pop motion-safe:animate-toast-in"
    data-testid="update-toast"
    @update:open="onOpenChange"
  >
    <ToastDescription class="flex-1 py-1 text-sm">{{ message }}</ToastDescription>
    <ToastAction v-if="!update.busy.value" :alt-text="label" as-child>
      <button
        type="button"
        class="h-touch shrink-0 rounded-control px-3 text-sm font-semibold underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-surface pointer-fine:h-9"
        @click="update.accept()"
      >
        {{ label }}
      </button>
    </ToastAction>
  </ToastRoot>
</template>
