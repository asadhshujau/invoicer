<script setup lang="ts">
import { Moon, Sun, SunMoon } from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'
import { computed } from 'vue'
import IconButton from '@/components/ui/IconButton.vue'
import { useUiStore } from '@/stores/ui'
import ThemeRadioItems from './ThemeRadioItems.vue'

// The theme toggle in a computer's toolbar (PLAN.md §4.2). A phone has the same choices
// in the top-bar menu. The icon shows the theme chosen.
const ui = useUiStore()
const icon = computed(() => ({ system: SunMoon, light: Sun, dark: Moon })[ui.theme])
</script>

<template>
  <DropdownMenuRoot :modal="false">
    <DropdownMenuTrigger as-child>
      <IconButton label="Theme"><component :is="icon" /></IconButton>
    </DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        align="end"
        :side-offset="4"
        class="z-40 min-w-44 rounded-card border border-border bg-surface p-1 text-fg shadow-pop motion-safe:data-[state=open]:animate-pop-in"
      >
        <ThemeRadioItems />
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
