<script setup lang="ts">
// A read-only page in the look of the Classic template, with what a capture library is
// most likely to get wrong: self-hosted serif and sans fonts, tabular figures, the
// accent colour in oklch from the theme, a logo, a rotated stamp, hairline rules and
// long wrapped text. A stand-in until the real paged view exists; the stamp's final
// design comes in Phase 6.
defineProps<{
  logoUrl: string
  pageNumber: number
  pageCount: number
  widthMm: number
  heightMm: number
}>()

const addresses = {
  from: 'M. Blue Lagoon, 3rd floor\nMajeedhee Magu, Malé 20026',
  to: 'H. Sunrise Building\nAmeenee Magu, Malé 20142',
  bank: 'Bank of Maldives\nAccount 7730000123456 (MVR)',
}

const rows = [
  ['Website design', 'Home, about and contact pages, responsive', '1', '12,500.00', '12,500.00'],
  ['Hosting (12 months)', 'Shared plan, renews 1 January 2028', '12', '350.00', '4,200.00'],
  ['Logo refresh', '', '1', '3,800.00', '3,800.00'],
  [
    'Photography',
    'Half-day shoot at the resort, 40 edited photos delivered in full resolution and web sizes',
    '1',
    '6,000.00',
    '6,000.00',
  ],
  ['Copywriting', 'English, per page', '6', '450.00', '2,700.00'],
  ['Domain renewal', 'example.mv', '1', '450.00', '450.00'],
] as const
</script>

<template>
  <div
    class="flex flex-col bg-paper px-[16mm] py-[15mm] font-serif text-[10.5pt] leading-normal text-ink"
    :style="{ width: `${widthMm}mm`, height: `${heightMm}mm`, '--accent': 'oklch(0.45 0.13 195)' }"
    data-trial-page
  >
    <div class="grid grid-cols-2 gap-x-10 gap-y-6">
      <div class="flex flex-col gap-1">
        <img
          :src="logoUrl"
          alt="Logo"
          class="mb-2 block max-h-[20mm] max-w-[60mm] object-contain object-left"
        />
        <p class="font-sans text-sheet-xs font-semibold tracking-wide text-ink-muted uppercase">
          From
        </p>
        <p class="text-sheet-lg font-semibold">Coral Reef Studio Pvt Ltd</p>
        <p class="whitespace-pre-line">{{ addresses.from }}</p>
        <p class="text-sheet-sm text-ink-muted">TIN 1012345GST501</p>
      </div>
      <div class="flex flex-col items-end gap-1 text-right">
        <h1 class="text-sheet-title font-semibold tracking-wide text-accent">TAX INVOICE</h1>
        <p class="tabular-nums">No. INV-0007</p>
        <p class="tabular-nums">Date 2 Dec 2026</p>
        <p class="tabular-nums">Due 16 Dec 2026</p>
      </div>
      <div class="flex flex-col gap-1">
        <p class="font-sans text-sheet-xs font-semibold tracking-wide text-ink-muted uppercase">
          Bill to
        </p>
        <p class="text-sheet-lg font-semibold">Acme Pvt Ltd</p>
        <p class="whitespace-pre-line">{{ addresses.to }}</p>
        <p class="text-sheet-sm text-ink-muted">TIN 1098765GST501</p>
      </div>
    </div>

    <table class="mt-10 w-full border-collapse">
      <thead>
        <tr
          class="border-b-2 border-accent font-sans text-sheet-xs tracking-wide text-ink-muted uppercase"
        >
          <th class="py-2 text-left font-semibold">Description</th>
          <th class="py-2 pl-4 text-right font-semibold">Qty</th>
          <th class="py-2 pl-4 text-right font-semibold">Rate</th>
          <th class="py-2 pl-4 text-right font-semibold">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row[0]" class="border-b border-rule align-top">
          <td class="py-2 pr-4">
            <p>{{ row[0] }}</p>
            <p v-if="row[1]" class="text-sheet-sm text-ink-muted">{{ row[1] }}</p>
          </td>
          <td class="py-2 pl-4 text-right tabular-nums">{{ row[2] }}</td>
          <td class="py-2 pl-4 text-right tabular-nums">{{ row[3] }}</td>
          <td class="py-2 pl-4 text-right tabular-nums">{{ row[4] }}</td>
        </tr>
      </tbody>
    </table>

    <div class="relative mt-6 ml-auto w-[80mm] tabular-nums">
      <div class="flex justify-between py-1"><span>Subtotal</span><span>29,650.00</span></div>
      <div class="flex justify-between py-1"><span>GST 8%</span><span>2,372.00</span></div>
      <div class="flex justify-between border-t-2 border-accent py-2 text-sheet-lg font-semibold">
        <span>Total (MVR)</span><span>32,022.00</span>
      </div>
      <div class="flex justify-between py-1 text-ink-muted">
        <span>Amount paid</span><span>32,022.00</span>
      </div>
      <div class="flex justify-between py-1 font-semibold">
        <span>Balance due</span><span>0.00</span>
      </div>

      <div
        class="absolute top-2 -left-[52mm] -rotate-12 rounded-[2mm] border-[0.8mm] border-stamp px-[4mm] py-[1.5mm] text-center font-sans text-stamp opacity-85"
        aria-hidden="true"
      >
        <p class="text-[22pt] leading-none font-bold tracking-[0.15em]">PAID</p>
        <p class="mt-1 text-[8pt] font-semibold tracking-wide">2 DEC 2026</p>
      </div>
    </div>

    <div class="mt-10 grid grid-cols-2 gap-10 text-sheet-sm">
      <div>
        <p class="font-sans text-sheet-xs font-semibold tracking-wide text-ink-muted uppercase">
          Payment details
        </p>
        <p class="whitespace-pre-line">{{ addresses.bank }}</p>
      </div>
      <div>
        <p class="font-sans text-sheet-xs font-semibold tracking-wide text-ink-muted uppercase">
          Notes
        </p>
        <p>Thank you for your business. Fractions: ½ ¼ — en dash – and “quotes”.</p>
      </div>
    </div>

    <p class="mt-auto pt-6 text-right font-sans text-sheet-xs text-ink-muted tabular-nums">
      Trial page {{ pageNumber }} of {{ pageCount }}
    </p>
  </div>
</template>
