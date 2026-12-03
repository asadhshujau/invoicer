<script setup lang="ts">
import {
  FilePlus,
  FolderOpen,
  PanelRightClose,
  PanelRightOpen,
  Printer,
  SlidersHorizontal,
} from '@lucide/vue'
import Button from '@/components/ui/Button.vue'
import IconButton from '@/components/ui/IconButton.vue'
import { useExport } from '@/composables/useExport'
import { useInvoiceList } from '@/composables/useInvoiceList'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import OverflowMenu from './OverflowMenu.vue'
import PaidButton from './PaidButton.vue'
import SaveIndicator from './SaveIndicator.vue'
import ThemeMenu from './ThemeMenu.vue'

// The slim top bar: app name and save state. On a phone, Invoices, Settings and the menu;
// on a computer, Invoices, the settings panel toggle, New, Mark as paid, the menu and the
// primary Export PDF.
defineProps<{ settingsPanelId: string }>()

const store = useInvoiceStore()
const ui = useUiStore()
const { exportPdf } = useExport()
const { openList } = useInvoiceList()
</script>

<template>
  <header
    class="sticky top-0 z-20 border-b border-border bg-surface pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
  >
    <div class="flex h-14 items-center gap-4 pr-2 pl-4 lg:pr-4">
      <h1 class="text-base font-semibold tracking-tight">Invoicer</h1>
      <SaveIndicator />
      <div class="ml-auto flex items-center gap-1 lg:gap-2">
        <IconButton
          label="Invoices"
          aria-haspopup="dialog"
          class="lg:hidden"
          :disabled="!store.ready"
          @click="openList"
        >
          <FolderOpen />
        </IconButton>
        <div class="hidden lg:block">
          <Button variant="ghost" aria-haspopup="dialog" :disabled="!store.ready" @click="openList">
            <FolderOpen aria-hidden="true" />
            Invoices
          </Button>
        </div>
        <IconButton
          label="Settings"
          aria-haspopup="dialog"
          class="lg:hidden"
          @click="ui.settingsSheetOpen = true"
        >
          <SlidersHorizontal />
        </IconButton>
        <div class="hidden lg:block">
          <Button
            variant="ghost"
            :aria-expanded="ui.settingsPanelOpen"
            :aria-controls="settingsPanelId"
            @click="ui.settingsPanelOpen = !ui.settingsPanelOpen"
          >
            <PanelRightClose v-if="ui.settingsPanelOpen" aria-hidden="true" />
            <PanelRightOpen v-else aria-hidden="true" />
            Settings
          </Button>
        </div>
        <div class="hidden lg:block">
          <Button
            variant="ghost"
            aria-haspopup="dialog"
            :disabled="!store.ready"
            @click="ui.newInvoiceDialogOpen = true"
          >
            <FilePlus aria-hidden="true" />
            New
          </Button>
        </div>
        <div class="hidden lg:block">
          <PaidButton />
        </div>
        <OverflowMenu />
        <div class="hidden lg:block">
          <ThemeMenu />
        </div>
        <div class="hidden lg:block">
          <Button variant="primary" :disabled="!store.ready" @click="exportPdf">
            <Printer aria-hidden="true" />
            Export PDF
          </Button>
        </div>
      </div>
    </div>
  </header>
</template>
