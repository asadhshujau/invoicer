<script setup lang="ts">
import { useId } from 'vue'
import { hintClass, sectionHeadingClass } from '@/components/ui/controlClasses'
import { RESPONSIBILITY_TEXT } from '../responsibility'

// The last section of the settings (PLAN.md §4.11): where the data is kept, and that the
// person making an invoice answers for it, still to be read once the notice above the
// invoice is dismissed. Part of the app only; never on the sheet.
const headingId = useId()
</script>

<template>
  <section :aria-labelledby="headingId" data-testid="about">
    <h3 :id="headingId" :class="sectionHeadingClass">About Invoicer</h3>
    <p :class="[hintClass, 'mt-0']">
      Your invoices stay in this browser. Nothing is sent anywhere.
    </p>
    <p :class="hintClass">{{ RESPONSIBILITY_TEXT }}</p>
  </section>
</template>
