<script setup lang="ts">
import { X } from '@lucide/vue'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui'
import { computed, ref } from 'vue'
import IconButton from './IconButton.vue'

// A panel that slides up from the bottom of a phone screen. Closes with the close
// button, Escape, a tap outside, or a swipe down on its top edge.
defineProps<{ title: string; description: string }>()
const open = defineModel<boolean>('open', { required: true })
// Where focus goes on closing can be decided by the parent: prevent the event's default.
const emit = defineEmits<{ closeAutoFocus: [event: Event] }>()

// A swipe further than this, or faster than this, closes the sheet.
const CLOSE_DISTANCE_PX = 96
const CLOSE_SPEED_PX_PER_MS = 0.6

const dragY = ref(0)
let dragStart: { y: number; time: number } | null = null

function onPointerDown(event: PointerEvent): void {
  // The close button handles its own taps; capturing the pointer would swallow them.
  if (event.button !== 0 || (event.target as Element).closest('button')) return
  dragStart = { y: event.clientY, time: event.timeStamp }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent): void {
  if (dragStart) dragY.value = Math.max(0, event.clientY - dragStart.y)
}

function onPointerEnd(event: PointerEvent): void {
  if (!dragStart) return
  const speed = dragY.value / Math.max(1, event.timeStamp - dragStart.time)
  if (dragY.value > CLOSE_DISTANCE_PX || speed > CLOSE_SPEED_PX_PER_MS) open.value = false
  dragStart = null
  dragY.value = 0
}

const contentStyle = computed(() =>
  dragY.value > 0 ? { transform: `translateY(${dragY.value}px)`, transition: 'none' } : undefined,
)
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay
        class="fixed inset-0 z-40 bg-scrim motion-safe:data-[state=closed]:animate-fade-out motion-safe:data-[state=open]:animate-fade-in"
      />
      <DialogContent
        class="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-h-[85dvh] max-w-xl flex-col rounded-t-card bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-fg shadow-pop outline-none motion-safe:transition-transform motion-safe:data-[state=closed]:animate-sheet-out motion-safe:data-[state=open]:animate-sheet-in"
        :style="contentStyle"
        @close-auto-focus="emit('closeAutoFocus', $event)"
      >
        <div
          class="shrink-0 cursor-grab touch-none select-none"
          data-testid="sheet-handle"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerEnd"
          @pointercancel="onPointerEnd"
        >
          <div
            class="mx-auto mt-2 h-1.5 w-10 rounded-full bg-border-strong"
            aria-hidden="true"
          ></div>
          <div class="flex items-center justify-between gap-4 py-1 pr-2 pl-4">
            <DialogTitle class="text-base font-semibold">{{ title }}</DialogTitle>
            <DialogClose as-child>
              <IconButton label="Close"><X /></IconButton>
            </DialogClose>
          </div>
        </div>
        <DialogDescription class="sr-only">{{ description }}</DialogDescription>
        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-6">
          <slot />
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
