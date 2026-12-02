<script setup lang="ts">
import { ImagePlus, PenLine, RefreshCw, Signature, Trash2 } from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import SignaturePad from '@/components/app/SignaturePad.vue'
import EditableText from '@/components/fields/EditableText.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { menuItemClass } from '@/components/ui/controlClasses'
import { useImageFile } from '@/composables/useImageFile'
import { useIsPaged } from '@/composables/useSheetMode'
import { IMAGE_MIME_TYPES } from '@/domain/images'
import { useAssetsStore } from '@/stores/assets'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import { sheetAddButtonClass, sheetButtonClass } from './sheetControls'

// The signature at the foot of the invoice (PLAN.md §4.10), with the same explicit
// buttons as a logo: Add signature, which reads Replace signature once there is one and
// offers drawing it or choosing an image, and Remove, shown only then. The signer's
// name goes under the line. The paged view shows the signature and the name, or
// nothing when there is no signature.
const store = useInvoiceStore()
const assets = useAssetsStore()
const ui = useUiStore()
const paged = useIsPaged()

const signature = computed(() => store.invoice.signature)
const image = computed(() => assets.get(signature.value?.assetId))

const { busy, message, acceptFile, report } = useImageFile({
  noun: 'signature',
  save: (prepared) => store.setSignature(prepared),
})

const input = useTemplateRef<HTMLInputElement>('input')
const addButton = useTemplateRef<HTMLButtonElement>('addButton')
const drawing = ref(false)
const messageId = useId()

function chooseFile(): void {
  input.value?.click()
}

async function onPicked(): Promise<void> {
  const file = input.value?.files?.[0]
  if (input.value) input.value.value = ''
  if (file) await acceptFile(file)
}

async function onDrawn(drawn: Blob): Promise<void> {
  drawing.value = false
  await acceptFile(drawn)
}

async function remove(): Promise<void> {
  message.value = null
  const removed = store.removeSignature()
  if (removed) {
    ui.offerUndo('Signature removed', () => void store.restoreSignature(removed).then(report))
  }
  await nextTick()
  addButton.value?.focus()
}
</script>

<template>
  <section
    v-if="!paged || image"
    aria-label="Signature"
    class="flex flex-col items-start @table:items-end"
    data-testid="signature"
  >
    <div class="flex w-full flex-col items-start @table:w-[16em]">
      <template v-if="image">
        <img
          :src="image.url"
          alt="Signature"
          :width="image.width"
          :height="image.height"
          class="block h-auto max-h-20 w-auto max-w-full object-contain object-left @paper:max-h-[22mm]"
          data-testid="signature-image"
        />
        <div class="w-full border-t border-ink-muted pt-[0.3em]">
          <EditableText
            :model-value="signature?.signerName ?? ''"
            label="Name under the signature"
            placeholder="Name (optional)"
            autocapitalize="words"
            class="text-sheet-sm"
            @update:model-value="store.setSignerName($event)"
          />
        </div>
      </template>

      <template v-if="!paged">
        <div :class="['flex flex-wrap items-center gap-x-1 print:hidden', image && 'mt-1 -ml-2']">
          <DropdownMenuRoot :modal="false">
            <DropdownMenuTrigger as-child>
              <button
                ref="addButton"
                type="button"
                :class="[sheetButtonClass, !image && sheetAddButtonClass]"
                :disabled="busy"
                :aria-describedby="message ? messageId : undefined"
              >
                <RefreshCw v-if="image" aria-hidden="true" />
                <Signature v-else aria-hidden="true" />
                {{ busy ? 'Adding signature…' : image ? 'Replace signature' : 'Add signature' }}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuPortal>
              <DropdownMenuContent
                align="start"
                :side-offset="4"
                class="z-40 min-w-48 rounded-card border border-border bg-surface p-1 text-fg shadow-pop motion-safe:data-[state=open]:animate-pop-in"
              >
                <DropdownMenuItem :class="menuItemClass" @select="drawing = true">
                  <PenLine aria-hidden="true" /> Draw signature
                </DropdownMenuItem>
                <DropdownMenuItem :class="menuItemClass" @select="chooseFile">
                  <ImagePlus aria-hidden="true" /> Choose an image
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenuPortal>
          </DropdownMenuRoot>
          <button
            v-if="image"
            type="button"
            :class="sheetButtonClass"
            :disabled="busy"
            @click="remove"
          >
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

        <Dialog
          v-model:open="drawing"
          title="Draw your signature"
          description="Sign in the box with your finger, a pen or the mouse."
        >
          <SignaturePad @done="onDrawn" @cancel="drawing = false" />
        </Dialog>
      </template>
    </div>
  </section>
</template>
