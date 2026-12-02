<script setup lang="ts">
import { computed } from 'vue'
import { useInvoiceStore } from '@/stores/invoice'
import ClassicTemplate from './templates/ClassicTemplate.vue'

// The editing view of the sheet (PLAN.md §5.5). This element is the size container the
// sheet's layout queries, so the layout follows the sheet's width, never the screen's.
// The brand colour reaches the sheet only through --accent.
const store = useInvoiceStore()
const style = computed(() => ({ '--accent': store.invoice.appearance.accent }))
</script>

<template>
  <div class="@container w-full" :style="style" data-testid="sheet">
    <ClassicTemplate />
  </div>
</template>
