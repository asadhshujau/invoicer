import {
  computed,
  inject,
  nextTick,
  onScopeDispose,
  provide,
  shallowRef,
  watch,
  type ComputedRef,
  type InjectionKey,
} from 'vue'
import { isBlankLine } from '@/domain/lines'
import { PAGE_SIZES } from '@/domain/page'
import { planPages, type MeasuredBlock, type PagePlan } from '@/domain/pagination'
import { useInvoiceStore } from '@/stores/invoice'

/**
 * Decides the invoice's pages (PLAN.md §5.5). A hidden copy of the paged sheet
 * (PageMeasure) is measured, planPages() breaks it into pages, and every rendering of
 * the pages (Preview, the PDF file, print) draws that one plan, so they never differ.
 * It measures again whenever the invoice changes, a font or image loads, or the
 * measured copy changes size.
 */

/** A part of the sheet as placed on a page. `rows` names the line items it holds. */
export type PageSegment =
  | { kind: 'header' }
  | { kind: 'rows'; ids: readonly string[] }
  | { kind: 'totals' }
  | { kind: 'payments' }
  | { kind: 'notes' }
  | { kind: 'signature' }

/** The parts other than line items, in the order they appear. */
const BLOCK_KINDS = ['header', 'totals', 'payments', 'notes', 'signature'] as const
type BlockKind = (typeof BLOCK_KINDS)[number]

function isBlockKind(key: string): key is BlockKind {
  return (BLOCK_KINDS as readonly string[]).includes(key)
}

export interface Pagination {
  pages: ComputedRef<PageSegment[][]>
  /** The whole sheet as one column, for measuring. */
  allSegments: ComputedRef<PageSegment[]>
  /** The parts too tall for any page, in words ("line 3"): they are cut off. */
  tooTall: ComputedRef<string[]>
  /** Measures the given copy of the sheet from now on. Returns a function to stop. */
  attach(root: HTMLElement): () => void
  /** Resolves once fonts and images have loaded and the pages match the invoice. */
  settle(): Promise<void>
}

const PAGINATION: InjectionKey<Pagination> = Symbol('pagination')

/** CSS pixels per millimetre (96 per inch). */
const PX_PER_MM = 96 / 25.4

const ROW_PREFIX = 'row:'

/**
 * Parts that never start a page without the part printed just before them: the
 * signature goes over with the notes, payment details and terms, or, when none is
 * filled in, with the payments, or the totals when there are no payments.
 */
const KEEP_WITH_PREVIOUS: ReadonlySet<string> = new Set(['signature'])

function segmentsFor(keys: readonly string[]): PageSegment[] {
  const segments: PageSegment[] = []
  for (const key of keys) {
    if (key.startsWith(ROW_PREFIX)) {
      const id = key.slice(ROW_PREFIX.length)
      const last = segments.at(-1)
      if (last?.kind === 'rows') segments[segments.length - 1] = { ...last, ids: [...last.ids, id] }
      else segments.push({ kind: 'rows', ids: [id] })
    } else if (isBlockKind(key)) {
      segments.push({ kind: key })
    }
  }
  return segments
}

function samePlan(a: PagePlan | null, b: PagePlan): boolean {
  return a !== null && JSON.stringify(a) === JSON.stringify(b)
}

function createPagination(): Pagination {
  const store = useInvoiceStore()
  const plan = shallowRef<PagePlan | null>(null)
  let root: HTMLElement | null = null

  // Lines nobody has typed into are not printed.
  const printedLineIds = computed(() =>
    store.invoice.items.filter((item) => !isBlankLine(item)).map((item) => item.id),
  )

  const allSegments = computed<PageSegment[]>(() => [
    { kind: 'header' },
    ...(printedLineIds.value.length > 0
      ? [{ kind: 'rows', ids: printedLineIds.value } as const]
      : []),
    { kind: 'totals' },
    { kind: 'payments' },
    { kind: 'notes' },
    { kind: 'signature' },
  ])

  const pages = computed(() =>
    plan.value ? plan.value.pages.map(segmentsFor) : [allSegments.value],
  )

  const tooTall = computed(() => {
    const numbers = new Map(store.invoice.items.map((item, index) => [item.id, index + 1]))
    return (plan.value?.tooTall ?? []).map((key) => {
      if (key.startsWith(ROW_PREFIX)) return `line ${numbers.get(key.slice(ROW_PREFIX.length))}`
      return key === 'header' ? 'the details at the top' : `the ${key}`
    })
  })

  function measure(): void {
    const article = root?.querySelector('article')
    // Only the screen's layout counts. While printing (or with print styles applied)
    // the measured copy is hidden and would measure as empty, collapsing the plan.
    if (!article || article.getClientRects().length === 0) return
    if (window.matchMedia?.('print').matches) return
    const size = PAGE_SIZES[store.invoice.appearance.pageSize]
    const style = getComputedStyle(article)
    const contentHeight =
      size.heightMm * PX_PER_MM - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)

    const blocks: MeasuredBlock[] = []
    let previousBottom: number | null = null
    for (const element of article.querySelectorAll<HTMLElement>('[data-block], [data-line-id]')) {
      const rect = element.getBoundingClientRect()
      const lineId = element.dataset.lineId
      const key = lineId ? `${ROW_PREFIX}${lineId}` : (element.dataset.block ?? '')
      blocks.push({
        key,
        height: rect.height,
        spaceBefore: previousBottom === null ? 0 : rect.top - previousBottom,
        row: lineId !== undefined,
        keepWithPrevious: KEEP_WITH_PREVIOUS.has(key),
      })
      previousBottom = rect.bottom
    }
    const head = article.querySelector('[data-items-head]')
    const next = planPages(blocks, {
      contentHeight,
      rowHeadHeight: head?.getBoundingClientRect().height ?? 0,
    })
    if (!samePlan(plan.value, next)) plan.value = next
  }

  let scheduled = false
  function schedule(): void {
    if (scheduled) return
    scheduled = true
    // After Vue has drawn the change, so the measured copy is current.
    void nextTick(() => {
      scheduled = false
      measure()
    })
  }

  watch(() => store.invoice, schedule, { deep: true })
  const resizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
  const fonts = typeof document === 'undefined' ? undefined : document.fonts

  function attach(element: HTMLElement): () => void {
    root = element
    resizes?.observe(element)
    // Image load events do not bubble, but they can be caught on the way down.
    element.addEventListener('load', schedule, true)
    fonts?.addEventListener('loadingdone', schedule)
    schedule()
    return () => {
      resizes?.unobserve(element)
      element.removeEventListener('load', schedule, true)
      fonts?.removeEventListener('loadingdone', schedule)
      if (root === element) root = null
    }
  }

  async function settle(): Promise<void> {
    await nextTick()
    await fonts?.ready
    const images = root ? [...root.querySelectorAll('img')] : []
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)))
    measure()
    await nextTick()
  }

  onScopeDispose(() => resizes?.disconnect())

  return { pages, allSegments, tooTall, attach, settle }
}

/** Creates the page plan for the app. Call once, in the root component. */
export function providePagination(): Pagination {
  const pagination = createPagination()
  provide(PAGINATION, pagination)
  return pagination
}

export function usePagination(): Pagination {
  const pagination = inject(PAGINATION, null)
  if (!pagination) throw new Error('usePagination() needs providePagination() above it.')
  return pagination
}
