<script setup lang="ts">
import InvoiceMeta from '../InvoiceMeta.vue'
import ItemsTable from '../ItemsTable.vue'
import NotesBlock from '../NotesBlock.vue'
import PartyBlock from '../PartyBlock.vue'
import TotalsBlock from '../TotalsBlock.vue'

// Classic: serif type, the title and rules in the accent colour.
// Narrow sheet (a phone): one column, title and details first, then the parties.
// Wide sheet: the parties on the left, title and details on the right.
// At paper width the sheet is the real page: page size, margins in mm, type in pt;
// on a touch screen the type stays at 16 px, so fields are comfortable to type in.
</script>

<template>
  <article
    aria-label="Invoice"
    class="rounded-sheet bg-paper px-4 py-6 font-serif text-base leading-normal text-ink shadow-sheet @paper:min-h-(--page-height) @paper:px-[16mm] @paper:py-[15mm] @paper:text-[10.5pt] @table:px-10 @table:py-10 @paper:pointer-coarse:text-base"
  >
    <div class="grid gap-8 @table:grid-cols-2 @table:gap-x-10 @table:gap-y-6">
      <InvoiceMeta class="@table:col-start-2 @table:row-span-2 @table:row-start-1" />
      <PartyBlock side="from" class="@table:col-start-1 @table:row-start-1" />
      <PartyBlock side="to" class="@table:col-start-1 @table:row-start-2" />
    </div>

    <ItemsTable class="mt-10" />
    <TotalsBlock class="mt-6" />
    <NotesBlock class="mt-10" />
  </article>
</template>
