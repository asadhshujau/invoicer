<script setup lang="ts">
import { computed } from 'vue'
import { useInvoiceStore, type SaveError, type StorageIssue } from '@/stores/invoice'

// Plain-language reasons why changes may not be kept, each with what to do next.
// Non-blocking: the invoice stays usable underneath.

const ISSUE_MESSAGES: Record<StorageIssue, string> = {
  unavailable:
    'This browser isn’t letting Invoicer save, so changes will be lost when you close the page. Private or incognito windows often block saving: try a normal window.',
  newerVersion:
    'Your invoice was saved by a newer version of Invoicer. Reload the page to open it. Until then, changes made here won’t be saved.',
  unreadable:
    'Your saved invoice couldn’t be opened, so a blank one has been started. The old copy has been kept, not deleted.',
}

const SAVE_ERROR_MESSAGES: Record<SaveError, string> = {
  storageFull:
    'Your latest changes couldn’t be saved because this device is low on storage. Free up some space and Invoicer will try again with your next change.',
  failed: 'Your latest changes couldn’t be saved. Invoicer will try again with your next change.',
}

const store = useInvoiceStore()

const messages = computed(() => {
  const list: string[] = []
  if (store.storageIssue) list.push(ISSUE_MESSAGES[store.storageIssue])
  if (store.saveError) list.push(SAVE_ERROR_MESSAGES[store.saveError])
  return list
})
</script>

<template>
  <div role="status">
    <p
      v-for="message in messages"
      :key="message"
      class="mb-4 rounded-card border border-warning bg-surface px-4 py-3 text-sm leading-relaxed text-fg"
    >
      {{ message }}
    </p>
  </div>
</template>
