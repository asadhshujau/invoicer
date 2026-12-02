<script setup lang="ts">
// Empty app shell (Phase 0). The sheet editor arrives in Phase 3.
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
      <div
        class="mx-auto aspect-[210/297] w-full max-w-[210mm] rounded-sheet bg-paper shadow-sheet"
        aria-hidden="true"
      ></div>
    </main>
  </div>
</template>
