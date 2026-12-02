<script setup lang="ts">
import { Check, Pipette } from '@lucide/vue'
import { RadioGroupItem, RadioGroupRoot } from 'reka-ui'
import { computed, useId } from 'vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import { hintClass, sectionHeadingClass } from '@/components/ui/controlClasses'
import { ACCENT_PRESETS, isReadableOnPaper, onAccentColor } from '@/domain/color'
import type { TemplateName } from '@/domain/invoice'
import { TEMPLATE_NAMES, TEMPLATES } from '@/domain/templates'
import { useInvoiceStore } from '@/stores/invoice'

// The sheet's template and accent colour (PLAN.md §4.10): preset swatches, or any colour
// from the picker. A colour too light to read on white paper gets a quiet warning.
const store = useInvoiceStore()

const templateOptions = TEMPLATE_NAMES.map((value) => ({
  value,
  label: TEMPLATES[value].label,
  title: TEMPLATES[value].description,
}))

const accent = computed(() => store.invoice.appearance.accent)
const isPreset = computed(() => ACCENT_PRESETS.some((preset) => preset.color === accent.value))
const readable = computed(() => isReadableOnPaper(accent.value))

function onSwatch(value: unknown): void {
  if (typeof value === 'string') store.setAccent(value)
}

const ids = { template: useId(), accent: useId(), custom: useId(), warning: useId() }
// The swatches flow as inline boxes, wrapping like words, so the presets and the custom
// colour share rows. The preset group is an inline box rather than `display: contents`,
// which would leave it no box to take focus: Tab would skip every swatch.
const swatchClass =
  'relative m-0.5 inline-grid size-touch align-middle place-items-center rounded-full outline-none ring-offset-2 ring-offset-surface focus-visible:ring-2 focus-visible:ring-focus pointer-fine:size-9 [&_svg]:size-4'
</script>

<template>
  <section class="flex flex-col gap-5">
    <div>
      <h3 :id="ids.template" :class="sectionHeadingClass">Template</h3>
      <SegmentedControl
        :model-value="store.invoice.appearance.template"
        :options="templateOptions"
        :aria-labelledby="ids.template"
        class="w-full"
        @update:model-value="store.setTemplate($event as TemplateName)"
      />
      <p :class="hintClass">
        {{ TEMPLATES[store.invoice.appearance.template].description }}. Switching keeps everything
        you typed.
      </p>
    </div>

    <div>
      <h3 :id="ids.accent" :class="sectionHeadingClass">Colour</h3>
      <div class="-m-0.5 leading-none">
        <RadioGroupRoot
          :model-value="isPreset ? accent : undefined"
          :aria-labelledby="ids.accent"
          :aria-describedby="readable ? undefined : ids.warning"
          orientation="horizontal"
          loop
          class="inline"
          @update:model-value="onSwatch"
        >
          <RadioGroupItem
            v-for="preset in ACCENT_PRESETS"
            :key="preset.color"
            :value="preset.color"
            :aria-label="preset.name"
            :title="preset.name"
            :class="swatchClass"
            data-testid="accent-swatch"
          >
            <span
              class="size-7 rounded-full ring-1 ring-fg/25 ring-inset pointer-fine:size-6"
              :style="{ backgroundColor: preset.color }"
            ></span>
            <Check
              v-if="preset.color === accent"
              class="absolute"
              :style="{ color: onAccentColor(preset.color) }"
              aria-hidden="true"
            />
          </RadioGroupItem>
        </RadioGroupRoot>

        <!-- Any colour: the browser's own picker, under a swatch showing the custom colour. -->
        <label :class="[swatchClass, 'cursor-pointer focus-within:ring-2 focus-within:ring-focus']">
          <span class="sr-only">Custom colour</span>
          <span
            class="size-7 rounded-full ring-1 ring-fg/25 ring-inset pointer-fine:size-6"
            :style="{
              background: isPreset
                ? 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)'
                : accent,
            }"
          ></span>
          <Check
            v-if="!isPreset"
            class="absolute"
            :style="{ color: onAccentColor(accent) }"
            aria-hidden="true"
          />
          <Pipette
            v-else
            class="absolute text-white drop-shadow-[0_1px_1px_rgb(0_0_0/0.6)]"
            aria-hidden="true"
          />
          <input
            :id="ids.custom"
            type="color"
            :value="accent"
            class="absolute inset-0 size-full cursor-pointer opacity-0"
            @input="store.setAccent(($event.target as HTMLInputElement).value)"
          />
        </label>
      </div>
      <p v-if="!readable" :id="ids.warning" class="mt-2 text-sm text-warning">
        This colour is light, so the title and headings may be hard to read on white paper.
      </p>
    </div>
  </section>
</template>
