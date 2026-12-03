<script setup lang="ts">
import { Download, Share2 } from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import PagedInvoice from '@/components/paper/PagedInvoice.vue'
import BottomSheet from '@/components/ui/BottomSheet.vue'
import Button from '@/components/ui/Button.vue'
import { useIsDesktop } from '@/composables/useMediaQuery'
import { usePageStyle } from '@/composables/usePageStyle'
import { usePagination } from '@/composables/usePagination'
import { loadPdfLibraries, makePdfFile, PdfError } from '@/composables/usePdfFile'
import { canShareFiles, downloadFile, shareFile } from '@/composables/useShare'
import { exportFileName } from '@/domain/fileName'
import { isBlankInvoice } from '@/domain/lines'
import { PAGE_SIZES } from '@/domain/page'
import { useClientsStore } from '@/stores/clients'
import { useInvoiceStore } from '@/stores/invoice'
import { useUiStore } from '@/stores/ui'

// Save PDF (PLAN.md §4.7): the sheet slides up and shows the pages while the file is
// made on the device, then offers Save and, where the browser can share files, Share.
// Share must start from a direct tap, so it is enabled only once the file is ready.
// The pages are captured from an unscaled copy of the paged view, out of sight.
// Saving or sharing the file remembers the client on it (PLAN.md §4.12).
const ui = useUiStore()
const store = useInvoiceStore()
const clients = useClientsStore()
const pagination = usePagination()
const isDesktop = useIsDesktop()
const pageStyle = usePageStyle()
const canShare = canShareFiles()

type State = 'building' | 'ready' | 'failed'
const state = ref<State>('building')
const done = ref(0)
const pageImages = ref<string[]>([])
const file = shallowRef<File | null>(null)
const failure = ref('')
const notice = ref('')
const capture = useTemplateRef<HTMLElement>('capture')
let controller: AbortController | null = null

const fileName = computed(() => exportFileName(store.invoice))
const pageCount = computed(() => pagination.pages.value.length)
const title = computed(() => (isDesktop.value ? 'Download PDF file' : 'Save PDF'))
// Saving a blank invoice is allowed, as any invoice is; it just says what it will hold.
const blank = computed(() => isBlankInvoice(store.invoice))

const sizeText = computed(() => {
  const bytes = file.value?.size ?? 0
  const megabytes = bytes / 1024 / 1024
  const format = (value: number, unit: 'kilobyte' | 'megabyte', digits: number) =>
    new Intl.NumberFormat('en', { style: 'unit', unit, maximumFractionDigits: digits }).format(
      value,
    )
  return megabytes >= 1 ? format(megabytes, 'megabyte', 1) : format(bytes / 1024, 'kilobyte', 0)
})

const status = computed(() => {
  const pages = `${pageCount.value} ${pageCount.value === 1 ? 'page' : 'pages'}`
  if (state.value === 'failed') return failure.value
  if (state.value === 'ready') return `Ready: ${pages}, ${sizeText.value}.`
  return `Preparing page ${Math.min(done.value + 1, pageCount.value)} of ${pageCount.value}…`
})

function messageFor(error: unknown): string {
  if (error instanceof PdfError && error.reason === 'load') {
    return 'Invoicer couldn’t load what it needs to make the PDF. Reload the page and try again.'
  }
  if (error instanceof PdfError && error.reason === 'memory') {
    return 'This device ran out of memory making the PDF. Close other apps or tabs, then try again.'
  }
  return 'The PDF couldn’t be made. Try again; if it keeps happening, reload the page.'
}

function release(): void {
  controller?.abort()
  controller = null
  for (const url of pageImages.value) URL.revokeObjectURL(url)
  pageImages.value = []
  file.value = null
  done.value = 0
  notice.value = ''
}

async function build(): Promise<void> {
  release()
  const current = new AbortController()
  controller = current
  state.value = 'building'
  void loadPdfLibraries().catch(() => undefined)
  try {
    await pagination.settle()
    await nextTick()
    const pages = [...(capture.value?.querySelectorAll<HTMLElement>('[data-page]') ?? [])]
    const images = pages.flatMap((page) => [...page.querySelectorAll('img')])
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)))
    const blob = await makePdfFile(
      pages,
      PAGE_SIZES[store.invoice.appearance.pageSize],
      ({ pageImage, index }) => {
        pageImages.value[index] = URL.createObjectURL(pageImage)
        done.value = index + 1
      },
      current.signal,
    )
    if (current.signal.aborted) return
    file.value = new File([blob], fileName.value, { type: 'application/pdf' })
    state.value = 'ready'
  } catch (error) {
    if (current.signal.aborted) return
    failure.value = messageFor(error)
    state.value = 'failed'
  }
}

function save(): void {
  if (!file.value) return
  downloadFile(file.value, file.value.name)
  void clients.remember(store.invoice.to)
  notice.value = isDesktop.value
    ? 'Downloaded. Look for it in your Downloads folder.'
    : 'Saved. Look for it in your Downloads.'
}

async function share(): Promise<void> {
  if (!file.value) return
  notice.value = ''
  const result = await shareFile(file.value, fileName.value.replace(/\.pdf$/, ''))
  if (result === 'shared') void clients.remember(store.invoice.to)
  if (result === 'failed') {
    notice.value = 'Sharing didn’t work. Save the file instead, then attach it from your Downloads.'
  }
}

watch(
  () => ui.exportSheetOpen,
  (open) => {
    if (open) void build()
    else release()
  },
)
onBeforeUnmount(release)
</script>

<template>
  <BottomSheet
    v-model:open="ui.exportSheetOpen"
    :title="title"
    description="Your invoice as a PDF file, made on this device. Nothing is uploaded."
  >
    <div class="flex flex-col gap-4" data-testid="export-sheet">
      <p
        aria-live="polite"
        :class="['text-sm', state === 'failed' ? 'text-danger' : 'text-fg-muted']"
        data-testid="export-status"
      >
        {{ status }}
      </p>
      <p
        v-if="blank"
        class="rounded-control border border-border px-3 py-2 text-sm text-fg-muted"
        data-testid="blank-note"
      >
        Nothing is filled in yet, so the PDF shows only the title, dates and totals. Add your
        business, the client and a line first.
      </p>
      <p
        v-if="pagination.tooTall.value.length"
        class="rounded-control border border-warning px-3 py-2 text-sm"
      >
        Too long to fit on one page, so it is cut off: {{ pagination.tooTall.value.join(', ') }}.
        Shorten it to show it in full.
      </p>

      <ol class="grid grid-cols-2 gap-3" :style="pageStyle" aria-label="Pages">
        <li
          v-for="index in pageCount"
          :key="index"
          class="aspect-(--page-ratio) overflow-hidden rounded-sheet border border-border bg-paper"
        >
          <img
            v-if="pageImages[index - 1]"
            :src="pageImages[index - 1]"
            :alt="`Page ${index}`"
            class="size-full object-contain"
          />
          <div v-else class="size-full bg-rule motion-safe:animate-pulse" aria-hidden="true"></div>
        </li>
      </ol>

      <p class="truncate text-sm text-fg-muted" data-testid="export-file-name">{{ fileName }}</p>

      <!-- Pinned to the foot of the sheet, within thumb reach however many pages there are. -->
      <div
        class="sticky -bottom-6 order-last -mx-4 mt-auto flex flex-col gap-2 border-t border-border bg-surface px-4 pt-3 pb-6"
      >
        <div class="flex flex-wrap gap-2">
          <Button v-if="state === 'failed'" variant="primary" class="flex-1" @click="build">
            Try again
          </Button>
          <template v-else>
            <Button variant="primary" class="flex-1" :disabled="state !== 'ready'" @click="save">
              <Download aria-hidden="true" />
              {{ isDesktop ? 'Download' : 'Save to phone' }}
            </Button>
            <Button v-if="canShare" class="flex-1" :disabled="state !== 'ready'" @click="share">
              <Share2 aria-hidden="true" />
              Share
            </Button>
          </template>
        </div>
        <p aria-live="polite" class="text-sm text-fg-muted empty:hidden">{{ notice }}</p>
      </div>
    </div>
  </BottomSheet>

  <Teleport to="body">
    <div
      v-if="ui.exportSheetOpen"
      ref="capture"
      class="pointer-events-none fixed top-0 left-[-10000px]"
      aria-hidden="true"
      inert
    >
      <PagedInvoice />
    </div>
  </Teleport>
</template>
