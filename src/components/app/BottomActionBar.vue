<script setup lang="ts">
import { SlidersHorizontal } from '@lucide/vue'
import Button from '@/components/ui/Button.vue'
import { useSoftKeyboardOpen } from '@/composables/useSoftKeyboard'
import { useUiStore } from '@/stores/ui'

// Actions within thumb reach on phones and tablets (PLAN.md §4.1). Preview, Mark as paid
// and Save PDF join Settings here as their phases land. Hidden while the on-screen
// keyboard is up, so it never covers the field being typed in.
const ui = useUiStore()
const keyboardOpen = useSoftKeyboardOpen()
</script>

<template>
  <nav
    v-show="!keyboardOpen"
    aria-label="Actions"
    class="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] shadow-bar lg:hidden"
    data-testid="bottom-bar"
  >
    <div class="flex h-16 items-center gap-2 px-3">
      <Button aria-haspopup="dialog" @click="ui.settingsSheetOpen = true">
        <SlidersHorizontal aria-hidden="true" />
        Settings
      </Button>
    </div>
  </nav>
</template>
