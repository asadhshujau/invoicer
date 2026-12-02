<script setup lang="ts">
import { Download } from '@lucide/vue'
import Button from '@/components/ui/Button.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import { useExport } from '@/composables/useExport'
import { useSoftKeyboardOpen } from '@/composables/useSoftKeyboard'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import PaidButton from './PaidButton.vue'

// Actions within thumb reach on phones and tablets (PLAN.md §4.1): Edit / Preview,
// Mark as paid and the primary Save PDF. Hidden while the on-screen
// keyboard is up, so it never covers the field being typed in.
const store = useInvoiceStore()
const ui = useUiStore()
const keyboardOpen = useSoftKeyboardOpen()
const { savePdfFile } = useExport()

const views = [
  { value: 'edit', label: 'Edit' },
  { value: 'preview', label: 'Preview' },
] as const
</script>

<template>
  <nav
    v-show="!keyboardOpen"
    aria-label="Actions"
    class="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] shadow-bar lg:hidden"
    data-testid="bottom-bar"
  >
    <div class="flex h-16 items-center gap-2 px-3">
      <SegmentedControl v-model="ui.view" :options="views" dense aria-label="View" />
      <div class="ml-auto"><PaidButton compact /></div>
      <Button variant="primary" :disabled="!store.ready" @click="savePdfFile">
        <Download aria-hidden="true" />
        Save PDF
      </Button>
    </div>
  </nav>
</template>
