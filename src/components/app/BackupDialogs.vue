<script setup lang="ts">
import { computed } from 'vue'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { useBackup } from '@/composables/useBackup'
import { useUiStore } from '@/stores/ui'

// Import backup asks before replacing the invoice (PLAN.md §4.10), naming the invoice in
// the file. The same place says, in plain words, why a file could not be used.
const ui = useUiStore()
const { confirmImport, downloadBackup } = useBackup()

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

const described = computed(() => {
  const invoice = confirm.value?.invoice
  if (!invoice) return ''
  const number = invoice.number.trim()
  const client = invoice.to.name.trim()
  return [number, client && `for ${client}`].filter(Boolean).join(' ')
})
</script>

<template>
  <Dialog v-model:open="confirmOpen" title="Replace this invoice?">
    <template #description>
      The backup’s invoice<template v-if="described">, {{ described }},</template> takes the place
      of the one you have open. You can undo this for a few seconds.
    </template>
    <p v-if="confirm?.skippedImages" class="text-sm text-fg">
      {{
        confirm.skippedImages === 1
          ? 'One image in the file couldn’t be read, so it is left out.'
          : `${confirm.skippedImages} images in the file couldn’t be read, so they are left out.`
      }}
    </p>
    <button
      type="button"
      class="self-start rounded-control text-sm font-medium text-primary underline underline-offset-2 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-focus"
      @click="downloadBackup"
    >
      Download a backup of the open invoice first
    </button>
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
