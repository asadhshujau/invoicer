<script setup lang="ts">
import StorageNotice from '@/components/app/StorageNotice.vue'
import { useAutosave } from '@/composables/useAutosave'
import { useInvoiceStore } from '@/stores/invoice'

// The sheet editor arrives in Phase 3. Until the stored invoice has loaded, only a
// skeleton is shown, so there is never a flash of empty fields.
const store = useInvoiceStore()
void store.load()
useAutosave()
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header
      class="sticky top-0 z-10 border-b border-border bg-surface pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
    >
      <div class="mx-auto flex h-14 max-w-7xl items-center px-4">
        <h1 class="text-base font-semibold tracking-tight">Invoicer</h1>
      </div>
    </header>

    <main
      class="flex-1 px-4 pt-6 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
    >
      <div class="mx-auto w-full max-w-[210mm]">
        <template v-if="store.ready">
          <StorageNotice />
          <div
            class="aspect-[210/297] w-full rounded-sheet bg-paper shadow-sheet"
            data-testid="sheet"
            aria-hidden="true"
          ></div>
        </template>

        <div
          v-else
          class="aspect-[210/297] w-full rounded-sheet bg-paper p-[8%] shadow-sheet"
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
  </div>
</template>
