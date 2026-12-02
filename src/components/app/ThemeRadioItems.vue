<script setup lang="ts">
import { Check } from '@lucide/vue'
import { DropdownMenuItemIndicator, DropdownMenuRadioGroup, DropdownMenuRadioItem } from 'reka-ui'
import { useUiStore } from '@/stores/ui'
import { menuItemClass } from '@/components/ui/controlClasses'
import { isThemePreference, THEME_OPTIONS } from './themeOptions'

// The theme choices as radio items, for use inside a dropdown menu.
const ui = useUiStore()

function choose(value: unknown): void {
  if (isThemePreference(value)) ui.setTheme(value)
}
</script>

<template>
  <DropdownMenuRadioGroup :model-value="ui.theme" @update:model-value="choose">
    <DropdownMenuRadioItem
      v-for="option in THEME_OPTIONS"
      :key="option.value"
      :value="option.value"
      :class="menuItemClass"
    >
      <component :is="option.icon" aria-hidden="true" />
      <span class="flex-1">{{ option.label }}</span>
      <DropdownMenuItemIndicator><Check aria-hidden="true" /></DropdownMenuItemIndicator>
    </DropdownMenuRadioItem>
  </DropdownMenuRadioGroup>
</template>
