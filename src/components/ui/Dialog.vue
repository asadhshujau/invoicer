<script setup lang="ts">
import {
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui'
import { watch } from 'vue'

// A small centred dialog: a title, a sentence or two (the `description` prop, or the
// `description` slot for text with markup), and its buttons in the `actions` slot.
// Closes with Escape or a click outside; focus stays inside while it is open.
defineProps<{ title: string; description?: string }>()
const open = defineModel<boolean>('open', { required: true })

// Opened from a menu item, focus would go back to an item that has gone, leaving it
// nowhere: it goes back to the button that opened the menu instead. Read synchronously,
// while the item still has focus and the menu is still open.
let returnTo: HTMLElement | null = null
watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    const menu = document.activeElement?.closest('[role="menu"]')
    returnTo = menu?.id
      ? document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(menu.id)}"]`)
      : null
  },
  { flush: 'sync' },
)

function onCloseAutoFocus(event: Event): void {
  if (returnTo?.isConnected) {
    event.preventDefault()
    returnTo.focus()
  }
  returnTo = null
}
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay
        class="fixed inset-0 z-40 bg-scrim motion-safe:data-[state=closed]:animate-fade-out motion-safe:data-[state=open]:animate-fade-in"
      />
      <DialogContent
        class="fixed top-1/2 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-card bg-surface p-5 text-fg shadow-pop outline-none motion-safe:data-[state=open]:animate-pop-in"
        @close-auto-focus="onCloseAutoFocus"
      >
        <DialogTitle class="text-base font-semibold">{{ title }}</DialogTitle>
        <DialogDescription class="text-sm text-fg-muted">
          <slot name="description">{{ description }}</slot>
        </DialogDescription>
        <slot />
        <div class="mt-2 flex flex-wrap justify-end gap-2">
          <slot name="actions" />
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
