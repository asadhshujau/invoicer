<script setup lang="ts">
import { ImagePlus, RefreshCw, Trash2 } from '@lucide/vue'
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import { useImageFile } from '@/composables/useImageFile'
import { useIsPaged } from '@/composables/useSheetMode'
import { IMAGE_MIME_TYPES } from '@/domain/images'
import { useAssetsStore } from '@/stores/assets'
import { useInvoiceStore, type PartySide } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'

// A party's logo with explicit buttons (PLAN.md §4.4): Add logo, which reads Replace
// logo once there is one, and Remove, shown only then. On a phone, Add offers the
// gallery or the camera. On a computer an image can also be dropped on the slot, or
// pasted while one of its buttons has focus. The buttons and the empty slot are
// never exported: the paged view shows the logo alone, or nothing.
const props = defineProps<{ side: PartySide }>()

const store = useInvoiceStore()
const assets = useAssetsStore()
const ui = useUiStore()

const paged = useIsPaged()
const name = computed(() => (props.side === 'from' ? 'Your logo' : 'Client logo'))
const logo = computed(() => assets.get(store.invoice[props.side].logoAssetId))

const { busy, message, acceptFile, report } = useImageFile({
  noun: 'logo',
  save: (image) => store.setLogo(props.side, image),
})

const input = useTemplateRef<HTMLInputElement>('input')
const addButton = useTemplateRef<HTMLButtonElement>('addButton')
const messageId = useId()
const dragging = ref(false)

function pick(): void {
  input.value?.click()
}

async function onPicked(): Promise<void> {
  const file = input.value?.files?.[0]
  // Cleared so that picking the same file again still counts as a change.
  if (input.value) input.value.value = ''
  if (file) await acceptFile(file)
}

async function remove(): Promise<void> {
  message.value = null
  const removed = store.removeLogo(props.side)
  if (removed) {
    ui.offerUndo('Logo removed', () => void store.restoreLogo(removed).then(report))
  }
  // The Remove button is gone; Add logo takes its place.
  await nextTick()
  addButton.value?.focus()
}

function hasFiles(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes('Files') ?? false
}

function onDragOver(event: DragEvent): void {
  if (!hasFiles(event) || busy.value) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  dragging.value = true
}

function onDrop(event: DragEvent): void {
  dragging.value = false
  const file = event.dataTransfer?.files[0]
  if (!file) return
  event.preventDefault()
  void acceptFile(file)
}

function onPaste(event: ClipboardEvent): void {
  const file = event.clipboardData?.files[0]
  if (!file) return
  event.preventDefault()
  void acceptFile(file)
}

const imageClass =
  'block h-auto max-h-16 w-auto max-w-[12rem] object-contain object-left @paper:max-h-[20mm] @paper:max-w-[60mm]'

const buttonClass = [
  'inline-flex min-h-touch items-center gap-1.5 rounded-control px-2 font-sans text-sm text-ink-muted transition-colors pointer-fine:min-h-8',
  'outline-none hover:bg-sheet-field hover:text-ink focus-visible:ring-2 focus-visible:ring-sheet-focus',
  'disabled:cursor-wait disabled:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0',
].join(' ')
</script>

<template>
  <img
    v-if="paged && logo"
    :src="logo.url"
    :alt="name"
    :width="logo.width"
    :height="logo.height"
    :class="imageClass"
  />
  <div
    v-else-if="!paged"
    role="group"
    :aria-label="name"
    :aria-busy="busy"
    :data-logo="side"
    :class="[
      'flex flex-col items-start gap-1 rounded-[0.5em]',
      dragging && 'ring-2 ring-sheet-focus ring-offset-4 ring-offset-paper',
      !logo && 'print:hidden',
    ]"
    @dragover="onDragOver"
    @dragleave="dragging = false"
    @drop="onDrop"
    @paste="onPaste"
  >
    <img
      v-if="logo"
      :src="logo.url"
      :alt="name"
      :width="logo.width"
      :height="logo.height"
      :class="imageClass"
      data-testid="logo-image"
    />

    <!-- Plain buttons sit out by their padding so their icons line up with the text; the
         bordered Add logo lines up by its border. -->
    <div :class="['flex flex-wrap items-center gap-x-1 print:hidden', logo && '-ml-2']">
      <button
        ref="addButton"
        type="button"
        :class="[buttonClass, !logo && 'border border-dashed border-sheet-hover px-3']"
        :disabled="busy"
        :aria-describedby="message ? messageId : undefined"
        @click="pick"
      >
        <RefreshCw v-if="logo" aria-hidden="true" />
        <ImagePlus v-else aria-hidden="true" />
        {{ busy ? 'Adding logo…' : logo ? 'Replace logo' : 'Add logo' }}
      </button>
      <button v-if="logo" type="button" :class="buttonClass" :disabled="busy" @click="remove">
        <Trash2 aria-hidden="true" /> Remove
      </button>
    </div>

    <p
      :id="messageId"
      aria-live="polite"
      class="font-sans text-sm leading-snug text-sheet-danger empty:sr-only print:hidden"
      v-text="message ?? ''"
    ></p>

    <input
      ref="input"
      type="file"
      :accept="IMAGE_MIME_TYPES.join(',')"
      class="hidden"
      tabindex="-1"
      aria-hidden="true"
      @change="onPicked"
    />
  </div>
</template>
