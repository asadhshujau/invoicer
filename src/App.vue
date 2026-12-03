<script setup lang="ts">
import { useId, watch } from 'vue'
import AppBar from '@/components/app/AppBar.vue'
import BackupDialogs from '@/components/app/BackupDialogs.vue'
import BottomActionBar from '@/components/app/BottomActionBar.vue'
import ExportSheet from '@/components/app/ExportSheet.vue'
import InvoicesSheet from '@/components/app/InvoicesSheet.vue'
import NewInvoiceDialog from '@/components/app/NewInvoiceDialog.vue'
import PrintDialogs from '@/components/app/PrintDialogs.vue'
import SettingsPanel from '@/components/app/SettingsPanel.vue'
import ShortcutsDialog from '@/components/app/ShortcutsDialog.vue'
import ResponsibilityNotice from '@/components/app/ResponsibilityNotice.vue'
import StorageNotice from '@/components/app/StorageNotice.vue'
import UndoToast from '@/components/app/UndoToast.vue'
import UpdateToast from '@/components/app/UpdateToast.vue'
import InvoicePaper from '@/components/paper/InvoicePaper.vue'
import PagedInvoice from '@/components/paper/PagedInvoice.vue'
import PageMeasure from '@/components/paper/PageMeasure.vue'
import PagePreview from '@/components/paper/PagePreview.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import { useAppUpdate } from '@/composables/useAppUpdate'
import { useAutosave } from '@/composables/useAutosave'
import { focusSheetField } from '@/composables/useJumpToField'
import { useIsDesktop } from '@/composables/useMediaQuery'
import { usePageStyle } from '@/composables/usePageStyle'
import { providePagination } from '@/composables/usePagination'
import { usePrintSetup } from '@/composables/usePrint'
import { useShortcuts } from '@/composables/useShortcuts'
import { useKeepFieldAboveKeyboard } from '@/composables/useSoftKeyboard'
import { useTabSync } from '@/composables/useTabSync'
import { useTheme } from '@/composables/useTheme'
import { useClientsStore } from '@/stores/clients'
import { useInvoiceStore } from '@/stores/invoice'
import { useSavedItemsStore } from '@/stores/savedItems'
import { useUiStore } from '@/stores/ui'

// Until the stored invoice has loaded, only a skeleton is shown, so there is never a
// flash of empty fields.
const store = useInvoiceStore()
const ui = useUiStore()
useTheme()
void store.load()
void useClientsStore().load()
void useSavedItemsStore().load()
void ui.loadPrintHint()
useAutosave()
// Another tab's save is loaded here before this tab is edited again (PLAN.md §4.11).
useTabSync()
useKeepFieldAboveKeyboard()
// Offline and updates: a new version waits for Update now (PLAN.md §4.9).
const appUpdate = useAppUpdate()
// One page plan for Preview, the PDF file and print (PLAN.md §5.5).
const pagination = providePagination()
usePrintSetup()
useShortcuts(pagination)

const pageStyle = usePageStyle()
const settingsPanelId = useId()

// The GST checklist closes the settings sheet to go to a field: focus goes there, not
// back to the Settings button.
function onSettingsClosed(event: Event): void {
  const field = ui.fieldToFocus
  ui.fieldToFocus = null
  if (field && focusSheetField(field)) event.preventDefault()
}

// Phones and tablets use the settings bottom sheet; computers the side panel.
const isDesktop = useIsDesktop()
// The computer's sheet is already the page, so it has no Preview.
watch(isDesktop, (desktop) => {
  if (desktop) {
    ui.settingsSheetOpen = false
    ui.view = 'edit'
  }
})
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <AppBar :settings-panel-id="settingsPanelId" />

    <div class="flex flex-1">
      <main
        tabindex="-1"
        class="min-w-0 flex-1 px-3 pt-4 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[calc(6rem+env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] outline-none sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 lg:pb-12"
      >
        <div class="mx-auto w-full max-w-(--page-width)" :style="pageStyle">
          <template v-if="store.ready">
            <ResponsibilityNotice />
            <StorageNotice />
            <PagePreview v-if="ui.view === 'preview'" />
            <!-- Kept, not rebuilt, while previewing, so a half-typed field is not lost. -->
            <InvoicePaper v-show="ui.view === 'edit'" />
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
      description="Currency, GST, charges and appearance for this invoice."
      @close-auto-focus="onSettingsClosed"
    >
      <SettingsPanel />
    </BottomSheet>
    <UndoToast>
      <UpdateToast :update="appUpdate" />
    </UndoToast>
    <ExportSheet />
    <PrintDialogs />
    <BackupDialogs v-if="store.ready" />
    <NewInvoiceDialog v-if="store.ready" />
    <InvoicesSheet v-if="store.ready" />
    <ShortcutsDialog />
    <PageMeasure v-if="store.ready" />
    <!-- What changed when nothing visible says so, for screen readers (ui.announce). -->
    <p aria-live="polite" class="sr-only" data-testid="announcer">{{ ui.announcement }}</p>
  </div>

  <!-- What the print view prints: the paged view alone (styles/print.css). -->
  <div v-if="store.ready" class="hidden" data-print-root>
    <PagedInvoice />
  </div>
</template>
