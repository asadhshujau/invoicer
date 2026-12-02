<script setup lang="ts">
// A labelled button for the app chrome. 44 px tall on touch screens, smaller with a
// mouse. Put an icon before the text in the default slot.
withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'ghost' }>(), {
  variant: 'secondary',
})

const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-border-strong bg-surface text-fg hover:bg-surface-muted',
  ghost: 'text-fg hover:bg-surface-muted',
} as const
</script>

<template>
  <button
    type="button"
    :class="[
      'inline-flex h-touch items-center justify-center gap-2 rounded-control px-4 text-sm font-medium whitespace-nowrap transition-colors pointer-fine:h-9 pointer-fine:px-3',
      'outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
      'disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-[1.125rem] [&_svg]:shrink-0',
      VARIANTS[variant],
    ]"
  >
    <slot />
  </button>
</template>
