<script setup lang="ts">
import { computed } from 'vue'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { useExport } from '@/composables/useExport'
import { useUiStore } from '@/stores/ui'

// The one-time hint before the first print view, and the message for a browser that
// would not open one, which offers the PDF file instead (PLAN.md §4.7, §5.5).
const ui = useUiStore()
const { openPrintView, savePdfFile } = useExport()

const hintOpen = computed({
  get: () => ui.printDialog === 'hint',
  set: (open) => {
    if (!open) ui.printDialog = null
  },
})
const blockedOpen = computed({
  get: () => ui.printDialog === 'blocked',
  set: (open) => {
    if (!open) ui.printDialog = null
  },
})

async function continueToPrint(): Promise<void> {
  await ui.markPrintHintSeen()
  await openPrintView()
}
</script>

<template>
  <Dialog
    v-model:open="hintOpen"
    title="Save as PDF"
    description="Your browser’s print window opens next. To get a PDF file, set the destination (or printer) to “Save as PDF”, then choose Save. You can also print on paper from there."
  >
    <template #actions>
      <Button @click="hintOpen = false">Cancel</Button>
      <Button variant="primary" @click="continueToPrint">Open print window</Button>
    </template>
  </Dialog>

  <Dialog
    v-model:open="blockedOpen"
    title="The print window didn’t open"
    description="This browser didn’t open its print window. You can save the invoice as a PDF file instead."
  >
    <template #actions>
      <Button @click="blockedOpen = false">Close</Button>
      <Button variant="primary" @click="savePdfFile">Save PDF file</Button>
    </template>
  </Dialog>
</template>
