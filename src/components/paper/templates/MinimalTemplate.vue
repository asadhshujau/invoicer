<script setup lang="ts">
import type { PageSegment } from '@/composables/usePagination'
import InvoiceMeta from '../InvoiceMeta.vue'
import LogoSlot from '../LogoSlot.vue'
import PartyBlock from '../PartyBlock.vue'
import SheetArticle from '../SheetArticle.vue'

// Minimal: sans-serif type, thin rules in ink, the accent colour on the total alone.
// The logo, then the title and details, on the left at the top; then the two parties
// side by side. The logo has its own row so the parties start level: From beside Bill to,
// each name beside the other.
defineProps<{ segments?: readonly PageSegment[]; page?: boolean }>()
</script>

<template>
  <SheetArticle template="minimal" :segments="segments" :page="page" class="font-sans">
    <template #header>
      <div data-block="header" class="grid gap-8 @table:grid-cols-2 @table:gap-x-10 @table:gap-y-8">
        <LogoSlot class="-mb-4 @table:col-span-2" />
        <InvoiceMeta align="start" class="@table:col-span-2" />
        <PartyBlock side="from" :with-logo="false" />
        <PartyBlock side="to" />
      </div>
    </template>
  </SheetArticle>
</template>
