<script setup lang="ts">
import { PanelRightClose, PanelRightOpen } from '@lucide/vue'
import Button from '@/components/ui/Button.vue'
import { useUiStore } from '@/stores/ui'
import SaveIndicator from './SaveIndicator.vue'

// The slim top bar: app name and save state; on a computer, the settings panel toggle.
defineProps<{ settingsPanelId: string }>()

const ui = useUiStore()
</script>

<template>
  <header
    class="sticky top-0 z-20 border-b border-border bg-surface pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
  >
    <div class="flex h-14 items-center gap-4 px-4">
      <h1 class="text-base font-semibold tracking-tight">Invoicer</h1>
      <SaveIndicator />
      <div class="ml-auto hidden lg:block">
        <Button
          variant="ghost"
          :aria-expanded="ui.settingsPanelOpen"
          :aria-controls="settingsPanelId"
          @click="ui.settingsPanelOpen = !ui.settingsPanelOpen"
        >
          <PanelRightClose v-if="ui.settingsPanelOpen" aria-hidden="true" />
          <PanelRightOpen v-else aria-hidden="true" />
          Settings
        </Button>
      </div>
    </div>
  </header>
</template>
