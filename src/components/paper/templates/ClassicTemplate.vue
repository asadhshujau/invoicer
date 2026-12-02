<script setup lang="ts">
import type { PageSegment } from '@/composables/usePagination'
import InvoiceMeta from '../InvoiceMeta.vue'
import PartyBlock from '../PartyBlock.vue'
import SheetArticle from '../SheetArticle.vue'

// Classic: serif type, the title and rules in the accent colour.
// Narrow sheet (a phone): one column, title and details first, then the parties.
// Wide sheet: the parties on the left, title and details on the right.
defineProps<{ segments?: readonly PageSegment[]; page?: boolean }>()
</script>

<template>
  <SheetArticle template="classic" :segments="segments" :page="page" class="font-serif">
    <template #header>
      <div data-block="header" class="grid gap-8 @table:grid-cols-2 @table:gap-x-10 @table:gap-y-6">
        <InvoiceMeta class="@table:col-start-2 @table:row-span-2 @table:row-start-1" />
        <PartyBlock side="from" class="@table:col-start-1 @table:row-start-1" />
        <PartyBlock side="to" class="@table:col-start-1 @table:row-start-2" />
      </div>
    </template>
  </SheetArticle>
</template>
