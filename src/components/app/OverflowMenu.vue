<script setup lang="ts">
import { Ellipsis, FileDown, Printer } from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'
import { computed } from 'vue'
import IconButton from '@/components/ui/IconButton.vue'
import { useExport } from '@/composables/useExport'
import { useIsDesktop } from '@/composables/useMediaQuery'
import { canPrint } from '@/composables/usePrint'
import { useInvoiceStore } from '@/stores/invoice'

// The top bar's menu (⋯) for less-used actions. Each device has the other way to a PDF
// here (PLAN.md §4.7): Download PDF file on a computer, Print on a phone. Backup, example
// data and shortcuts join it in later phases.
const store = useInvoiceStore()
const isDesktop = useIsDesktop()
const { savePdfFile, openPrintView } = useExport()
const printable = canPrint()
// A menu with nothing in it would be a broken button: on a phone that cannot print, none.
const hasItems = computed(() => isDesktop.value || printable)

const itemClass =
  'flex min-h-touch cursor-default items-center gap-3 rounded-[0.5rem] px-3 text-sm outline-none select-none pointer-fine:min-h-9 data-[disabled]:opacity-50 data-[highlighted]:bg-surface-muted [&_svg]:size-4'
</script>

<template>
  <DropdownMenuRoot v-if="hasItems" :modal="false">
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
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
