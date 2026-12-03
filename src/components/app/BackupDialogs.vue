<script setup lang="ts">
import { computed } from 'vue'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { useBackup } from '@/composables/useBackup'
import { useUiStore } from '@/stores/ui'

// Import backup asks first (PLAN.md §4.10, §4.14), saying how many of the backup's invoices
// are new here and which one opens. The same place says, in plain words, why a file could
// not be used.
const ui = useUiStore()
const { confirmImport } = useBackup()

const confirm = computed(() => (ui.backupDialog?.kind === 'confirm' ? ui.backupDialog : null))
const problem = computed(() => (ui.backupDialog?.kind === 'problem' ? ui.backupDialog : null))

function openState(kind: 'confirm' | 'problem') {
  return computed({
    get: () => ui.backupDialog?.kind === kind,
    set: (open) => {
      if (!open) ui.backupDialog = null
    },
  })
}
const confirmOpen = openState('confirm')
const problemOpen = openState('problem')

/** The invoice that opens, as "INV-0007 for Book Corner". */
const opens = computed(() => {
  const invoice = confirm.value?.invoices[0]
  if (!invoice) return ''
  const number = invoice.number.trim()
  const client = invoice.to.name.trim()
  return [number || 'the first one', client && `for ${client}`].filter(Boolean).join(' ')
})

const added = computed(() => {
  const count = confirm.value?.invoices.length ?? 0
  return count === 1 ? '1 invoice that isn’t' : `${count} invoices that aren’t`
})
</script>

<template>
  <Dialog v-model:open="confirmOpen" title="Import this backup?">
    <template #description>
      <template v-if="confirm?.invoices.length">
        Adds {{ added }} here yet<template v-if="confirm.inFile > confirm.invoices.length">
          (of {{ confirm.inFile }} in the backup)</template
        >, and opens {{ opens }}. Nothing here is changed or removed. You can undo this for a few
        seconds.
      </template>
      <template v-else>
        Every invoice in this backup is already here. Any saved clients and items it has that aren’t
        here yet are added.
      </template>
    </template>
    <p v-if="confirm?.skippedImages" class="text-sm text-fg">
      {{
        confirm.skippedImages === 1
          ? 'One image in the file couldn’t be read, so it is left out.'
          : `${confirm.skippedImages} images in the file couldn’t be read, so they are left out.`
      }}
    </p>
    <template #actions>
      <Button @click="confirmOpen = false">Cancel</Button>
      <Button variant="primary" @click="confirmImport">Import backup</Button>
    </template>
  </Dialog>

  <Dialog v-model:open="problemOpen" :title="problem?.title ?? ''" :description="problem?.message">
    <template #actions>
      <Button variant="primary" @click="problemOpen = false">OK</Button>
    </template>
  </Dialog>
</template>
