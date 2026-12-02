<script setup lang="ts">
// A button that shows only an icon, so `label` is its accessible name. 44 × 44 px on
// touch screens. `tone="sheet"` is for controls on the always-light sheet.
withDefaults(defineProps<{ label: string; tone?: 'chrome' | 'sheet' }>(), { tone: 'chrome' })

const TONES = {
  chrome:
    'text-fg-muted hover:bg-surface-muted hover:text-fg focus-visible:ring-focus data-[state=open]:bg-surface-muted',
  sheet:
    'text-ink-muted hover:bg-sheet-field hover:text-ink focus-visible:ring-sheet-focus data-[state=open]:bg-sheet-field data-[state=open]:text-ink',
} as const
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :class="[
      'inline-flex size-touch shrink-0 items-center justify-center rounded-control transition-colors pointer-fine:size-8',
      'outline-none focus-visible:ring-2 [&_svg]:size-[1.125rem]',
      TONES[tone],
    ]"
  >
    <slot />
  </button>
</template>
