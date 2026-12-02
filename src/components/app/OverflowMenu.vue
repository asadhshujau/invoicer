<script setup lang="ts">
import {
  DatabaseBackup,
  Ellipsis,
  FileDown,
  FileInput,
  FilePlus,
  Keyboard,
  Printer,
  Sparkles,
} from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'reka-ui'
import IconButton from '@/components/ui/IconButton.vue'
import { menuItemClass as itemClass } from '@/components/ui/controlClasses'
import { useBackup } from '@/composables/useBackup'
import { useExport } from '@/composables/useExport'
import { useIsDesktop } from '@/composables/useMediaQuery'
import { canPrint } from '@/composables/usePrint'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'
import ThemeRadioItems from './ThemeRadioItems.vue'

// The top bar's menu (⋯) for less-used actions. On a phone it holds New (PLAN.md §4.1);
// a computer has New in the toolbar. Each device has the other way to a PDF here
// (PLAN.md §4.7): Download PDF file on a computer, Print on a phone where the browser can.
// Then backup and the example invoice (PLAN.md §4.10). On a phone it also has the theme,
// which a computer has in its toolbar, and a computer has the keyboard shortcuts.
const store = useInvoiceStore()
const ui = useUiStore()
const isDesktop = useIsDesktop()
const { savePdfFile, openPrintView } = useExport()
const printable = canPrint()
const { downloadBackup, chooseBackup, loadExample } = useBackup()
</script>

<template>
  <DropdownMenuRoot :modal="false">
    <DropdownMenuTrigger as-child>
      <IconButton label="More actions"><Ellipsis /></IconButton>
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        align="end"
        :side-offset="4"
        class="z-40 min-w-52 rounded-card border border-border bg-surface p-1 text-fg shadow-pop motion-safe:data-[state=open]:animate-pop-in"
      >
        <DropdownMenuItem
          v-if="!isDesktop"
          :class="itemClass"
          :disabled="!store.ready"
          @select="ui.newInvoiceDialogOpen = true"
        >
          <FilePlus aria-hidden="true" /> New invoice
        </DropdownMenuItem>
        <DropdownMenuItem
          v-if="isDesktop"
          :class="itemClass"
          :disabled="!store.ready"
          @select="savePdfFile"
        >
          <FileDown aria-hidden="true" /> Download PDF file
        </DropdownMenuItem>
        <DropdownMenuItem
          v-else-if="printable"
          :class="itemClass"
          :disabled="!store.ready"
          @select="openPrintView"
        >
          <Printer aria-hidden="true" /> Print
        </DropdownMenuItem>
        <DropdownMenuSeparator class="my-1 h-px bg-border" />
        <DropdownMenuItem :class="itemClass" :disabled="!store.ready" @select="downloadBackup">
          <DatabaseBackup aria-hidden="true" /> Download backup
        </DropdownMenuItem>
        <DropdownMenuItem :class="itemClass" :disabled="!store.ready" @select="chooseBackup">
          <FileInput aria-hidden="true" /> Import backup
        </DropdownMenuItem>
        <DropdownMenuItem :class="itemClass" :disabled="!store.ready" @select="loadExample">
          <Sparkles aria-hidden="true" /> Load example
        </DropdownMenuItem>
        <template v-if="isDesktop">
          <DropdownMenuSeparator class="my-1 h-px bg-border" />
          <DropdownMenuItem :class="itemClass" @select="ui.shortcutsDialogOpen = true">
            <Keyboard aria-hidden="true" /> Keyboard shortcuts
          </DropdownMenuItem>
        </template>
        <template v-if="!isDesktop">
          <DropdownMenuSeparator class="my-1 h-px bg-border" />
          <DropdownMenuLabel class="px-3 pt-1 pb-1 text-xs font-medium text-fg-muted">
            Theme
          </DropdownMenuLabel>
          <ThemeRadioItems />
        </template>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
