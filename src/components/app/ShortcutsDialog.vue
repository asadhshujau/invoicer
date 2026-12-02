<script setup lang="ts">
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { SHORTCUTS, shortcutKeys } from '@/composables/useShortcuts'
import { useUiStore } from '@/stores/ui'

// The keyboard shortcuts (PLAN.md §4.10), from the menu on a computer.
const ui = useUiStore()
const shortcuts = SHORTCUTS.map(({ action, description }) => ({
  action,
  description,
  keys: shortcutKeys(action),
}))
</script>

<template>
  <Dialog
    v-model:open="ui.shortcutsDialogOpen"
    title="Keyboard shortcuts"
    description="The current line is the one with a field in focus."
  >
    <dl class="flex flex-col divide-y divide-border text-sm">
      <div
        v-for="shortcut in shortcuts"
        :key="shortcut.action"
        class="flex items-center justify-between gap-4 py-2"
      >
        <dt>{{ shortcut.description }}</dt>
        <dd class="flex shrink-0 gap-1">
          <kbd
            v-for="key in shortcut.keys"
            :key="key"
            class="min-w-7 rounded-control border border-border-strong bg-surface-muted px-1.5 py-0.5 text-center font-sans text-xs"
          >
            {{ key }}
          </kbd>
        </dd>
      </div>
    </dl>
    <template #actions>
      <Button variant="primary" @click="ui.shortcutsDialogOpen = false">Done</Button>
    </template>
  </Dialog>
</template>
