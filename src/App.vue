<script setup lang="ts">
import { useId, watch } from 'vue'
import AppBar from '@/components/app/AppBar.vue'
import BottomActionBar from '@/components/app/BottomActionBar.vue'
import SettingsPanel from '@/components/app/SettingsPanel.vue'
import StorageNotice from '@/components/app/StorageNotice.vue'
import UndoToast from '@/components/app/UndoToast.vue'
import InvoicePaper from '@/components/paper/InvoicePaper.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import { useAutosave } from '@/composables/useAutosave'
import { useIsDesktop } from '@/composables/useMediaQuery'
import { usePageStyle } from '@/composables/usePageStyle'
import { useKeepFieldAboveKeyboard } from '@/composables/useSoftKeyboard'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'

// Until the stored invoice has loaded, only a skeleton is shown, so there is never a
// flash of empty fields.
const store = useInvoiceStore()
const ui = useUiStore()
void store.load()
useAutosave()
useKeepFieldAboveKeyboard()

const pageStyle = usePageStyle()
const settingsPanelId = useId()

// Phones and tablets use the settings bottom sheet; computers the side panel.
const isDesktop = useIsDesktop()
watch(isDesktop, (desktop) => {
  if (desktop) ui.settingsSheetOpen = false
})
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <AppBar :settings-panel-id="settingsPanelId" />

    <div class="flex flex-1">
      <main
        class="min-w-0 flex-1 px-3 pt-4 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[calc(6rem+env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 lg:pb-12"
      >
        <div class="mx-auto w-full max-w-(--page-width)" :style="pageStyle">
          <template v-if="store.ready">
            <StorageNotice />
            <InvoicePaper />
          </template>

          <div
            v-else
            class="aspect-(--page-ratio) w-full rounded-sheet bg-paper p-[8%] shadow-sheet"
            aria-busy="true"
            data-testid="sheet-skeleton"
          >
            <span class="sr-only">Loading your invoice…</span>
            <div class="flex flex-col gap-4 motion-safe:animate-pulse" aria-hidden="true">
              <div class="h-6 w-2/5 self-end rounded-control bg-rule"></div>
              <div class="h-4 w-1/3 rounded-control bg-rule"></div>
              <div class="h-4 w-1/2 rounded-control bg-rule"></div>
              <div class="mt-8 h-4 w-full rounded-control bg-rule"></div>
              <div class="h-4 w-full rounded-control bg-rule"></div>
              <div class="h-4 w-3/4 rounded-control bg-rule"></div>
            </div>
          </div>
        </div>
      </main>

      <aside
        v-show="ui.settingsPanelOpen"
        :id="settingsPanelId"
        aria-label="Settings"
        class="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-80 shrink-0 overflow-y-auto overscroll-contain border-l border-border bg-surface px-5 py-6 lg:block"
      >
        <h2 class="mb-5 text-base font-semibold">Settings</h2>
        <SettingsPanel v-if="store.ready" />
      </aside>
    </div>

    <BottomActionBar />
    <BottomSheet
      v-model:open="ui.settingsSheetOpen"
      title="Settings"
      description="Currency and GST for this invoice."
    >
      <SettingsPanel />
    </BottomSheet>
    <UndoToast />
  </div>
</template>
