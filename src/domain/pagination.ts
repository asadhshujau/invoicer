/**
 * Splits the invoice into pages (PLAN.md §5.5). The blocks are measured in the browser
 * (usePagination); this decides where the pages break, so it can be tested on its own.
 *
 * Rules: a block never splits across pages; a page that begins with a line item repeats
 * the column headings first; space above a block is dropped when it starts a page; a
 * block kept with the one before it never starts a page alone: when it does not fit,
 * the block before it moves to the next page with it, as long as the two fit on a page.
 */

export interface MeasuredBlock {
  key: string
  /** The space above it when it follows the previous block on the same page. */
  spaceBefore: number
  height: number
  /** A line item. A page that starts with one shows the column headings above it. */
  row: boolean
  /** Never starts a page without the block before it, if the two fit on one page. */
  keepWithPrevious?: boolean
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
  let previous: MeasuredBlock | null = null

  const atTop = (block: MeasuredBlock): number =>
    block.height + (block.row ? layout.rowHeadHeight : 0)

  for (const block of blocks) {
    let page = pages[pages.length - 1] ?? []
    let needed = page.length === 0 ? atTop(block) : block.spaceBefore + block.height

    if (page.length > 0 && used + needed > layout.contentHeight + TOLERANCE) {
      // Take the block before along, unless it would leave its page empty or the two
      // would not fit on the next one either.
      const carried =
        block.keepWithPrevious &&
        previous !== null &&
        page.length > 1 &&
        atTop(previous) + block.spaceBefore + block.height <= layout.contentHeight + TOLERANCE
          ? previous
          : null
      if (carried) page.pop()
      page = carried ? [carried.key] : []
      pages.push(page)
      used = carried ? atTop(carried) : 0
      needed = carried ? block.spaceBefore + block.height : atTop(block)
    }
    page.push(block.key)
    used += needed
    if (atTop(block) > layout.contentHeight + TOLERANCE) tooTall.push(block.key)
    previous = block
  }

  return { pages, tooTall }
}
