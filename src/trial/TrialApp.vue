<script setup lang="ts">
import { Download, FileText, Share2 } from '@lucide/vue'
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef } from 'vue'
import Button from '@/components/ui/Button.vue'
import SegmentedControl from '@/components/ui/SegmentedControl.vue'
import { PAGE_SIZES } from '@/domain/page'
import type { PageSize } from '@/domain/invoice'
import { buildPdf, type CaptureLibrary, type ImageFormat, type TrialResult } from './capture'
import sampleLogo from './sample-logo.svg'
import TrialPage from './TrialPage.vue'

// The Phase 5 trial (PLAN.md §7): build a PDF from captured pages on a real phone,
// then save it, open it and share it. The results are copied back for the decision.

const library = ref<CaptureLibrary>('html2canvas-pro')
const dpi = ref<'150' | '200' | '250' | '300'>('200')
const format = ref<ImageFormat>('jpeg-92')
const pageCount = ref<'1' | '3'>('1')
const pageSize = ref<PageSize>('a4')
const logoUrl = ref(sampleLogo)
const logoName = ref('Sample logo (SVG)')

const building = ref(false)
const progress = ref(0)
const error = ref<string | null>(null)
const latest = shallowRef<TrialResult | null>(null)
const pdfUrl = ref<string | null>(null)
const log = ref<string[]>([])
const copied = ref(false)

const pagesRoot = useTemplateRef<HTMLElement>('pagesRoot')
const logoInput = useTemplateRef<HTMLInputElement>('logoInput')
const logText = useTemplateRef<HTMLTextAreaElement>('logText')

const page = computed(() => PAGE_SIZES[pageSize.value])
const fileName = 'Tax Invoice INV-0007 - Acme Pvt Ltd.pdf'

const environment = {
  secureContext: window.isSecureContext,
  displayMode: window.matchMedia('(display-mode: standalone)').matches
    ? 'installed app'
    : 'browser tab',
  canShareFiles: canShareFiles(),
  devicePixelRatio: window.devicePixelRatio,
  screen: `${screen.width}×${screen.height}`,
  userAgent: navigator.userAgent,
}

function canShareFiles(): boolean {
  if (!('canShare' in navigator)) return false
  const probe = new File(['%PDF-1.4'], 'probe.pdf', { type: 'application/pdf' })
  try {
    return navigator.canShare({ files: [probe] })
  } catch {
    return false
  }
}

function kb(bytes: number): string {
  return `${Math.round(bytes / 1024).toLocaleString('en')} KB`
}

function ms(value: number): string {
  return `${Math.round(value).toLocaleString('en')} ms`
}

function releaseLatest(): void {
  for (const result of latest.value?.pages ?? []) URL.revokeObjectURL(result.url)
  if (pdfUrl.value) URL.revokeObjectURL(pdfUrl.value)
  latest.value = null
  pdfUrl.value = null
}

async function build(): Promise<void> {
  const pages = [...(pagesRoot.value?.querySelectorAll<HTMLElement>('[data-trial-page]') ?? [])]
  releaseLatest()
  building.value = true
  progress.value = 0
  error.value = null
  const label = `${library.value}, ${dpi.value} dpi, ${format.value}, ${pageCount.value} page(s), ${page.value.label}, ${logoName.value}`
  try {
    const result = await buildPdf(
      pages,
      {
        library: library.value,
        dpi: Number(dpi.value),
        format: format.value,
        widthMm: page.value.widthMm,
        heightMm: page.value.heightMm,
      },
      (done) => (progress.value = done),
    )
    latest.value = result
    pdfUrl.value = URL.createObjectURL(result.pdf)
    const first = result.pages[0]
    log.value.push(
      [
        `OK — ${label}`,
        `  PDF ${kb(result.pdf.size)} (${kb(result.pdf.size / result.pages.length)} per page), total ${ms(result.totalMs)}`,
        `  page image ${first ? `${first.widthPx}×${first.heightPx}px` : '?'}, capture ${result.pages.map((p) => ms(p.captureMs)).join(' / ')}, encode ${result.pages.map((p) => ms(p.encodeMs)).join(' / ')}, PDF assembly ${ms(result.pdfMs)}`,
      ].join('\n'),
    )
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : String(caught)
    error.value = `The PDF could not be built: ${message}`
    log.value.push(`FAILED — ${label}\n  ${message}`)
  } finally {
    building.value = false
  }
}

function save(): void {
  if (!pdfUrl.value) return
  const link = document.createElement('a')
  link.href = pdfUrl.value
  link.download = fileName
  link.click()
  log.value.push(
    `Save tapped (${library.value}). Check Downloads: does the file open, and look right?`,
  )
}

async function share(): Promise<void> {
  const result = latest.value
  if (!result) return
  const file = new File([result.pdf], fileName, { type: 'application/pdf' })
  try {
    await navigator.share({ files: [file], title: fileName })
    log.value.push(`Share completed (${library.value}).`)
  } catch (caught) {
    const name = caught instanceof DOMException ? caught.name : 'Error'
    log.value.push(
      name === 'AbortError'
        ? 'Share sheet closed without sending.'
        : `Share FAILED: ${caught instanceof Error ? caught.message : String(caught)}`,
    )
  }
}

function pickLogo(): void {
  logoInput.value?.click()
}

function onLogoPicked(): void {
  const file = logoInput.value?.files?.[0]
  if (!file) return
  if (logoUrl.value !== sampleLogo) URL.revokeObjectURL(logoUrl.value)
  logoUrl.value = URL.createObjectURL(file)
  logoName.value = `${file.type || 'unknown type'}, ${kb(file.size)}`
}

const report = computed(() =>
  [
    'Invoicer — Phase 5 PDF trial',
    `Where: ${environment.displayMode}; secure context ${environment.secureContext ? 'yes' : 'NO'}; can share files ${environment.canShareFiles ? 'yes' : 'no'}`,
    `Screen ${environment.screen} @${environment.devicePixelRatio}x`,
    environment.userAgent,
    '',
    ...log.value,
  ].join('\n'),
)

async function copyReport(): Promise<void> {
  try {
    await navigator.clipboard.writeText(report.value)
    copied.value = true
  } catch {
    // Without clipboard access, select the text so it can be copied by hand.
    logText.value?.select()
  }
}

onBeforeUnmount(releaseLatest)
</script>

<template>
  <main
    class="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]"
  >
    <header class="flex flex-col gap-1">
      <h1 class="text-xl font-semibold">PDF export trial</h1>
      <p class="text-sm text-fg-muted">
        Builds a PDF from a sample invoice page on this device. Try each library, save the file,
        open it from Downloads, and share it. Then copy the results at the bottom.
      </p>
    </header>

    <section
      class="flex flex-col gap-1 rounded-card border border-border bg-surface p-4 text-sm"
      aria-label="This device"
    >
      <p>
        Running as: <strong>{{ environment.displayMode }}</strong>
      </p>
      <p>
        Secure context:
        <strong :class="environment.secureContext ? 'text-success' : 'text-danger'">
          {{ environment.secureContext ? 'yes' : 'no — Share and install will not work' }}
        </strong>
      </p>
      <p>
        File sharing:
        <strong>{{ environment.canShareFiles ? 'supported' : 'not supported here' }}</strong>
      </p>
      <p class="text-fg-muted">
        Screen {{ environment.screen }} at {{ environment.devicePixelRatio }}×
      </p>
    </section>

    <section class="flex flex-col gap-4" aria-label="Options">
      <div class="flex flex-col gap-1.5">
        <span id="library-label" class="text-sm font-medium">Capture library</span>
        <SegmentedControl
          v-model="library"
          aria-labelledby="library-label"
          :options="[
            { value: 'html2canvas-pro', label: 'html2canvas-pro' },
            { value: 'modern-screenshot', label: 'modern-screenshot' },
          ]"
        />
      </div>
      <div class="flex flex-col gap-1.5">
        <span id="dpi-label" class="text-sm font-medium">Resolution (dpi)</span>
        <SegmentedControl
          v-model="dpi"
          aria-labelledby="dpi-label"
          :options="[
            { value: '150', label: '150' },
            { value: '200', label: '200' },
            { value: '250', label: '250' },
            { value: '300', label: '300' },
          ]"
        />
      </div>
      <div class="flex flex-col gap-1.5">
        <span id="format-label" class="text-sm font-medium">Page image</span>
        <SegmentedControl
          v-model="format"
          aria-labelledby="format-label"
          :options="[
            { value: 'jpeg-92', label: 'JPEG 92' },
            { value: 'jpeg-85', label: 'JPEG 85' },
            { value: 'png', label: 'PNG' },
          ]"
        />
      </div>
      <div class="flex flex-wrap gap-4">
        <div class="flex flex-col gap-1.5">
          <span id="pages-label" class="text-sm font-medium">Pages</span>
          <SegmentedControl
            v-model="pageCount"
            aria-labelledby="pages-label"
            :options="[
              { value: '1', label: '1' },
              { value: '3', label: '3' },
            ]"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <span id="size-label" class="text-sm font-medium">Page size</span>
          <SegmentedControl
            v-model="pageSize"
            aria-labelledby="size-label"
            :options="[
              { value: 'a4', label: 'A4' },
              { value: 'letter', label: 'Letter' },
            ]"
          />
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <Button @click="pickLogo">Use my own logo</Button>
        <span class="text-sm text-fg-muted">{{ logoName }}</span>
        <input
          ref="logoInput"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          class="hidden"
          tabindex="-1"
          aria-hidden="true"
          @change="onLogoPicked"
        />
      </div>
    </section>

    <section class="flex flex-col gap-3" aria-label="Build and save">
      <Button variant="primary" :disabled="building" @click="build">
        <FileText aria-hidden="true" />
        {{
          building
            ? `Building page ${Math.min(progress + 1, Number(pageCount))} of ${pageCount}…`
            : 'Build PDF'
        }}
      </Button>
      <p v-if="error" role="alert" class="text-sm text-danger">{{ error }}</p>

      <div v-if="latest" class="flex flex-wrap gap-3">
        <Button variant="primary" @click="save"
          ><Download aria-hidden="true" /> Save to phone</Button
        >
        <Button v-if="environment.canShareFiles" @click="share"
          ><Share2 aria-hidden="true" /> Share</Button
        >
        <a
          v-if="pdfUrl"
          :href="pdfUrl"
          target="_blank"
          class="self-center text-sm text-primary underline"
        >
          Open PDF in a tab
        </a>
      </div>
      <p v-if="latest" class="text-sm text-fg-muted">
        {{ kb(latest.pdf.size) }} · {{ ms(latest.totalMs) }} · {{ latest.pages[0]?.widthPx }}×{{
          latest.pages[0]?.heightPx
        }}
        px per page
      </p>
    </section>

    <section v-if="latest" class="flex flex-col gap-3" aria-label="Captured pages">
      <h2 class="text-base font-semibold">What went into the PDF</h2>
      <p class="text-sm text-fg-muted">
        Pinch to zoom: check the fonts, the stamp, the logo and the colours.
      </p>
      <img
        v-for="(result, index) in latest.pages"
        :key="result.url"
        :src="result.url"
        :alt="`Captured page ${index + 1}`"
        class="w-full border border-border shadow-sheet"
      />
    </section>

    <section class="flex flex-col gap-3" aria-label="Results">
      <h2 class="text-base font-semibold">Results</h2>
      <textarea
        ref="logText"
        readonly
        :value="report"
        rows="10"
        aria-label="Results to send back"
        class="w-full rounded-control border border-border bg-surface p-3 font-mono text-xs text-fg"
      ></textarea>
      <Button @click="copyReport">{{ copied ? 'Copied' : 'Copy results' }}</Button>
    </section>

    <!-- The pages being captured: at true size, out of view, never scaled, so the
         capture sees exactly the page geometry. -->
    <div ref="pagesRoot" class="pointer-events-none fixed top-0 left-[-10000px]" aria-hidden="true">
      <TrialPage
        v-for="n in Number(pageCount)"
        :key="`${pageSize}-${n}`"
        :logo-url="logoUrl"
        :page-number="n"
        :page-count="Number(pageCount)"
        :width-mm="page.widthMm"
        :height-mm="page.heightMm"
      />
    </div>
  </main>
</template>
