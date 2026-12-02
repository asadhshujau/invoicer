<script setup lang="ts">
import type { PageSegment } from '@/composables/usePagination'
import InvoiceMeta from '../InvoiceMeta.vue'
import PartyBlock from '../PartyBlock.vue'
import SheetArticle from '../SheetArticle.vue'

// Modern: sans-serif type, the column headings and the total on bands of the accent
// colour, and the client on a pale tint of it.
// Narrow sheet: title and details first, then the parties.
// Wide sheet: the seller on the left and the details on the right, the client below
// across the page.
defineProps<{ segments?: readonly PageSegment[]; page?: boolean }>()
</script>

<template>
  <SheetArticle template="modern" :segments="segments" :page="page" class="font-sans">
    <template #header>
      <div data-block="header" class="grid gap-8 @table:grid-cols-2 @table:gap-x-10 @table:gap-y-8">
        <InvoiceMeta class="@table:col-start-2 @table:row-start-1" />
        <PartyBlock side="from" class="@table:col-start-1 @table:row-start-1" />
        <PartyBlock
          side="to"
          class="rounded-[0.4em] bg-accent-tint p-[1em] @table:col-span-2 @table:row-start-2"
        />
      </div>
    </template>
  </SheetArticle>
</template>
