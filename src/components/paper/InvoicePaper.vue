<script setup lang="ts">
import { useSheetColors } from '@/composables/useSheetColors'
import { provideSheetMode } from '@/composables/useSheetMode'
import TemplateSheet from './TemplateSheet.vue'

// The editing view of the sheet (PLAN.md §5.5). This element is the size container the
// sheet's layout queries, so the layout follows the sheet's width, never the screen's.
// The brand colour reaches the sheet only through --accent (useSheetColors).
provideSheetMode('edit')
const style = useSheetColors()
</script>

<template>
  <div class="@container w-full" :style="style" data-sheet="edit" data-testid="sheet">
    <TemplateSheet />
  </div>
</template>
