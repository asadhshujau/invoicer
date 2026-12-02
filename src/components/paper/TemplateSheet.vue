<script setup lang="ts">
import { computed } from 'vue'
import type { PageSegment } from '@/composables/usePagination'
import type { TemplateName } from '@/domain/invoice'
import { useInvoiceStore } from '@/stores/invoice'
import ClassicTemplate from './templates/ClassicTemplate.vue'
import MinimalTemplate from './templates/MinimalTemplate.vue'
import ModernTemplate from './templates/ModernTemplate.vue'

// The invoice's chosen template. Every rendering of the sheet (editing, Preview, the
// PDF file, print, and the copy that is measured) draws it through here.
defineProps<{ segments?: readonly PageSegment[]; page?: boolean }>()

const COMPONENTS = {
  classic: ClassicTemplate,
  modern: ModernTemplate,
  minimal: MinimalTemplate,
} satisfies Record<TemplateName, unknown>

const store = useInvoiceStore()
const component = computed(() => COMPONENTS[store.invoice.appearance.template])
</script>

<template>
  <component :is="component" :segments="segments" :page="page" />
</template>
