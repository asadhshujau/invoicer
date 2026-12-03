import { describe, expect, it } from 'vitest'
import { planPages, type MeasuredBlock } from './pagination'

const layout = { contentHeight: 1000, rowHeadHeight: 30 }

function block(key: string, height: number, spaceBefore = 0, row = false): MeasuredBlock {
  return { key, height, spaceBefore, row }
}

function rows(count: number, height: number, firstSpace: number): MeasuredBlock[] {
  return Array.from({ length: count }, (_, index) =>
    block(`row-${index + 1}`, height, index === 0 ? firstSpace : 0, true),
  )
}

describe('planPages', () => {
  it('always gives at least one page, even with nothing to place', () => {
    expect(planPages([], layout)).toEqual({ pages: [[]], tooTall: [] })
  })

  it('keeps a short invoice on one page', () => {
    const blocks = [block('header', 300), ...rows(3, 50, 80), block('totals', 150, 24)]
    expect(planPages(blocks, layout).pages).toEqual([
      ['header', 'row-1', 'row-2', 'row-3', 'totals'],
    ])
  })

  it('fills a page exactly to its content height', () => {
    // 300 + (100 + 500) + (0 + 100) = 1000
    const blocks = [block('header', 300), block('a', 500, 100, true), block('b', 100, 0, true)]
    expect(planPages(blocks, layout).pages).toEqual([['header', 'a', 'b']])
  })

  it('moves a row that does not fit whole to the next page, never splitting it', () => {
    // 300 + 650 = 950; the next row needs 60 more.
    const blocks = [block('header', 300), block('a', 570, 80, true), block('b', 60, 0, true)]
    expect(planPages(blocks, layout).pages).toEqual([['header', 'a'], ['b']])
  })

  it('counts the repeated column headings on a page that starts with a row', () => {
    // Page 2 starts with a row: 30 for the headings, then 10 rows of 97 = 1000.
    const blocks = [block('header', 900), ...rows(11, 97, 80)]
    const { pages } = planPages(blocks, layout)
    expect(pages).toHaveLength(3)
    expect(pages[0]).toEqual(['header'])
    expect(pages[1]).toHaveLength(10)
    expect(pages[2]).toEqual(['row-11'])
  })

  it('drops the space above a block that starts a page', () => {
    // Totals need 24 + 200 after the rows; on a page of their own, only 200.
    const blocks = [block('header', 400), ...rows(10, 55, 50), block('totals', 200, 24)]
    const { pages } = planPages(blocks, layout)
    expect(pages[1]).toEqual(['totals'])
  })

  it('splits a 40-line invoice into full pages, every row on exactly one page', () => {
    const blocks = [
      block('header', 320),
      ...rows(40, 46, 90),
      block('totals', 180, 24),
      block('notes', 120, 40),
    ]
    const { pages, tooTall } = planPages(blocks, layout)
    expect(tooTall).toEqual([])
    expect(pages.flat()).toEqual(blocks.map((b) => b.key))
    // Each page holds what fits, and no page could have taken the next block.
    for (const [index, page] of pages.entries()) {
      const placed = blocks.filter((b) => page.includes(b.key))
      const height = placed.reduce(
        (sum, b, i) =>
          sum + b.height + (i === 0 ? (b.row ? layout.rowHeadHeight : 0) : b.spaceBefore),
        0,
      )
      expect(height).toBeLessThanOrEqual(layout.contentHeight)
      const next = blocks[blocks.findIndex((b) => b.key === page.at(-1)) + 1]
      if (next && index < pages.length - 1) {
        expect(height + next.spaceBefore + next.height).toBeGreaterThan(layout.contentHeight)
      }
    }
    expect(pages.length).toBeGreaterThan(1)
  })

  it('accepts half a pixel of rounding, but no more', () => {
    expect(planPages([block('a', 600), block('b', 400.5)], layout).pages).toHaveLength(1)
    expect(planPages([block('a', 600), block('b', 400.6)], layout).pages).toHaveLength(2)
  })

  it('puts a block taller than a page on its own page and reports it', () => {
    const blocks = [block('header', 300), block('huge', 1200, 80, true), block('totals', 100, 24)]
    expect(planPages(blocks, layout)).toEqual({
      pages: [['header'], ['huge'], ['totals']],
      tooTall: ['huge'],
    })
  })

  it('reports a row that only overflows once the headings are repeated above it', () => {
    const blocks = [block('header', 990), block('row', 980, 10, true)]
    expect(planPages(blocks, layout).tooTall).toEqual(['row'])
  })

  describe('a block kept with the one before it', () => {
    const footer = (signatureHeight: number): MeasuredBlock[] => [
      block('header', 300),
      block('totals', 200, 24),
      block('payments', 150, 32),
      block('notes', 150, 40),
      { ...block('signature', signatureHeight, 40), keepWithPrevious: true },
    ]

    it('stays where it is when it fits', () => {
      // 300 + 224 + 182 + 190 + 100 = 996
      expect(planPages(footer(60), layout).pages).toEqual([
        ['header', 'totals', 'payments', 'notes', 'signature'],
      ])
    })

    it('takes the block before it to the next page instead of going alone', () => {
      expect(planPages(footer(100), layout).pages).toEqual([
        ['header', 'totals', 'payments'],
        ['notes', 'signature'],
      ])
    })

    it('goes alone when the two would not fit on one page together', () => {
      const blocks = [
        block('header', 300),
        block('notes', 600, 40),
        { ...block('signature', 400, 40), keepWithPrevious: true },
      ]
      expect(planPages(blocks, layout).pages).toEqual([['header', 'notes'], ['signature']])
    })

    it('never leaves a page empty to keep the two together', () => {
      const blocks = [
        block('notes', 900),
        { ...block('signature', 200, 40), keepWithPrevious: true },
      ]
      expect(planPages(blocks, layout).pages).toEqual([['notes'], ['signature']])
    })

    it('lets the block before it move as a whole when that is what does not fit', () => {
      const blocks = [
        block('header', 300),
        block('totals', 200, 24),
        block('payments', 500, 32),
        block('notes', 150, 40),
        { ...block('signature', 100, 40), keepWithPrevious: true },
      ]
      expect(planPages(blocks, layout).pages).toEqual([
        ['header', 'totals'],
        ['payments', 'notes', 'signature'],
      ])
    })
  })
})
