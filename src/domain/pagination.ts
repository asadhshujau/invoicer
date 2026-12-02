/**
 * Splits the invoice into pages (PLAN.md §5.5). The blocks are measured in the browser
 * (usePagination); this decides where the pages break, so it can be tested on its own.
 *
 * Rules: a block never splits across pages; a page that begins with a line item repeats
 * the column headings first; space above a block is dropped when it starts a page.
 */

export interface MeasuredBlock {
  key: string
  /** The space above it when it follows the previous block on the same page. */
  spaceBefore: number
  height: number
  /** A line item. A page that starts with one shows the column headings above it. */
  row: boolean
}

export interface PageLayout {
  /** The height a page has for content, inside its margins. */
  contentHeight: number
  /** The height of the column headings repeated above line items on a new page. */
  rowHeadHeight: number
}

export interface PagePlan {
  /** The keys of the blocks on each page, in order. There is always at least one page. */
  pages: string[][]
  /** Blocks taller than a page on their own: they start a page and are cut off at its foot. */
  tooTall: string[]
}

/** Absorbs sub-pixel rounding between measuring and drawing. */
const TOLERANCE = 0.5

export function planPages(blocks: readonly MeasuredBlock[], layout: PageLayout): PagePlan {
  const pages: string[][] = [[]]
  const tooTall: string[] = []
  let used = 0

  for (const block of blocks) {
    let page = pages[pages.length - 1] ?? []
    const atTop = block.height + (block.row ? layout.rowHeadHeight : 0)
    let needed = page.length === 0 ? atTop : block.spaceBefore + block.height

    if (page.length > 0 && used + needed > layout.contentHeight + TOLERANCE) {
      page = []
      pages.push(page)
      used = 0
      needed = atTop
    }
    page.push(block.key)
    used += needed
    if (atTop > layout.contentHeight + TOLERANCE) tooTall.push(block.key)
  }

  return { pages, tooTall }
}
