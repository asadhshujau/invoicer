<script setup lang="ts">
import { ToastAction, ToastDescription, ToastProvider, ToastRoot, ToastViewport } from 'reka-ui'
import { UNDO_DURATION_MS, useUiStore } from '@/stores/ui'

// "Line deleted · Undo". One at a time: a newer offer replaces the last. Sits above the
// bottom action bar on phones. A toast that only tells (ui.notify) has no button. The
// default slot holds other toasts that share the viewport (UpdateToast).
const ui = useUiStore()

function onOpenChange(id: number, open: boolean): void {
  if (!open) ui.dismissToast(id)
}
</script>

<template>
  <ToastProvider :duration="UNDO_DURATION_MS" swipe-direction="down" label="Notification">
    <!-- A one-item loop, so the handlers below hold on to the offer they were shown with. -->
    <ToastRoot
      v-for="offer in ui.toast ? [ui.toast] : []"
      :key="offer.id"
      :open="true"
      :duration="offer.durationMs"
      :class="[
        'pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-card bg-fg pl-4 text-surface shadow-pop motion-safe:animate-toast-in',
        offer.undo ? 'py-2 pr-2' : 'py-3 pr-4',
      ]"
      data-testid="toast"
      @update:open="onOpenChange(offer.id, $event)"
    >
      <ToastDescription class="flex-1 text-sm">{{ offer.message }}</ToastDescription>
      <ToastAction v-if="offer.undo" alt-text="Undo" as-child>
        <button
          type="button"
          class="h-touch rounded-control px-3 text-sm font-semibold underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-surface pointer-fine:h-9"
          @click="ui.undo(offer)"
        >
          Undo
        </button>
      </ToastAction>
    </ToastRoot>
    <slot />
    <ToastViewport
      class="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2 px-3 outline-none lg:bottom-6"
    />
  </ToastProvider>
</template>
