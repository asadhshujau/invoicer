import { expect, test, type Page } from '@playwright/test'
import { openWith } from './helpers'

// Reordering lines and the keyboard shortcuts (Phase 9). Rows reorder by touch on a
// phone, by mouse on a computer, and by keyboard on both.

const sheet = (page: Page) => page.getByTestId('sheet')
const rows = (page: Page) => sheet(page).locator('[data-line-id]')

/** The lines' descriptions, top to bottom. */
function order(page: Page) {
  return sheet(page)
    .locator('[data-line-id] [data-field="description"]')
    .evaluateAll((fields) => fields.map((field) => (field as HTMLInputElement).value))
}

const ITEMS = ['Service item 1', 'Service item 2', 'Service item 3', 'Service item 4']

/**
 * The key the app takes as Ctrl: ⌘ on a Mac. Asked of the page, not the machine running
 * the tests, because a device profile can say it is another platform.
 */
function modifier(page: Page): Promise<'Meta' | 'Control'> {
  return page.evaluate(() => {
    const data = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
    return /mac|iphone|ipad|ipod/i.test(data?.platform ?? navigator.platform) ? 'Meta' : 'Control'
  })
}

async function waitForSave(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveText('Saved')
}

test.describe('on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch drag is for phones')

  /** A finger on a line's grip: held, then moved down by `distance` px in small steps. */
  async function touchDrag(page: Page, index: number, distance: number, holdMs: number) {
    const cdp = await page.context().newCDPSession(page)
    const grip = await rows(page).nth(index).locator('[data-drag-handle]').boundingBox()
    if (!grip) throw new Error('no grip')
    const x = grip.x + grip.width / 2
    const y = grip.y + grip.height / 2
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', dy = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy }],
      })
    await touch('touchStart')
    await page.waitForTimeout(holdMs)
    for (let step = 1; step <= 12; step++) {
      await touch('touchMove', (distance * step) / 12)
      await page.waitForTimeout(30)
    }
    await touch('touchEnd')
  }

  test('a press-and-hold on the grip drags a line; a quick swipe scrolls', async ({ page }) => {
    await openWith(page, { lines: 4 })
    await rows(page).first().scrollIntoViewIfNeeded()
    const height = (await rows(page).first().boundingBox())?.height ?? 0

    // A swipe up from the grip with no hold is a scroll, not a drag.
    const scrolled = await page.evaluate(() => window.scrollY)
    await touchDrag(page, 1, -200, 0)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrolled)
    expect(await order(page)).toEqual(ITEMS)

    await rows(page).first().scrollIntoViewIfNeeded()
    await touchDrag(page, 0, height * 1.2, 350)
    await expect.poll(() => order(page)).toEqual([ITEMS[1], ITEMS[0], ITEMS[2], ITEMS[3]])
    await expect(page.getByTestId('announcer')).toHaveText('Moved to line 2 of 4')

    await waitForSave(page)
    await page.reload()
    await expect.poll(() => order(page)).toEqual([ITEMS[1], ITEMS[0], ITEMS[2], ITEMS[3]])
  })

  test('the grips are 44 px and always shown; nothing scrolls sideways', async ({ page }) => {
    await openWith(page, { lines: 2 })
    const grip = rows(page).first().locator('[data-drag-handle]')
    await expect(grip).toBeVisible()
    const box = await grip.boundingBox()
    expect(box?.width).toBeGreaterThanOrEqual(44)
    expect(box?.height).toBeGreaterThanOrEqual(44)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  })

  test('the row menu moves a line, for touch without dragging', async ({ page }) => {
    await openWith(page, { lines: 3 })
    await sheet(page).getByRole('button', { name: 'Actions, line 1' }).click()
    await expect(page.getByRole('menuitem', { name: /Move up/ })).toBeDisabled()
    await page.getByRole('menuitem', { name: /Move down/ }).click()
    await expect.poll(() => order(page)).toEqual([ITEMS[1], ITEMS[0], ITEMS[2]])
  })
})

test.describe('on a computer', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse drag and shortcuts are for computers')

  test('a line is dragged by its grip in the margin, straight down', async ({ page }) => {
    await openWith(page, { lines: 4 })
    const first = rows(page).first()
    // Clear of the window's edges, where a drag scrolls the page.
    await first.evaluate((row) => row.scrollIntoView({ block: 'center' }))
    await first.hover()
    const grip = await first.locator('[data-drag-handle]').boundingBox()
    const height = (await first.boundingBox())?.height ?? 0
    if (!grip) throw new Error('no grip')
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await page.mouse.down()
    for (let step = 1; step <= 20; step++) {
      await page.mouse.move(grip.x + grip.width / 2, grip.y + 4 + (height * 1.1 * step) / 20)
      await page.waitForTimeout(20)
    }
    await page.mouse.up()
    await expect.poll(() => order(page)).toEqual([ITEMS[1], ITEMS[0], ITEMS[2], ITEMS[3]])
  })

  test('Alt+↑/↓ moves the line being edited, keeping focus and the caret', async ({ page }) => {
    await openWith(page, { lines: 3 })
    const field = sheet(page).getByLabel('Description, line 1')
    await field.click()
    await field.evaluate((input: HTMLInputElement) => input.setSelectionRange(3, 3))

    await page.keyboard.press('Alt+ArrowDown')
    await expect.poll(() => order(page)).toEqual([ITEMS[1], ITEMS[0], ITEMS[2]])
    const focused = () =>
      page.evaluate(() => {
        const active = document.activeElement as HTMLInputElement
        return [active.getAttribute('aria-label'), active.selectionStart]
      })
    await expect.poll(focused).toEqual(['Description, line 2', 3])

    await page.keyboard.press('Alt+ArrowUp')
    await page.keyboard.press('Alt+ArrowUp')
    await expect.poll(() => order(page)).toEqual(ITEMS.slice(0, 3))
    await expect(page.getByTestId('announcer')).toHaveText('Moved to line 1 of 3')
  })

  test('the row menu moves a line and gives focus back to the row', async ({ page }) => {
    await openWith(page, { lines: 3 })
    await rows(page).nth(1).hover()
    await sheet(page).getByRole('button', { name: 'Actions, line 2' }).click()
    await page.getByRole('menuitem', { name: /Move down/ }).click()
    await expect.poll(() => order(page)).toEqual([ITEMS[0], ITEMS[2], ITEMS[1]])
    await expect(sheet(page).getByRole('button', { name: 'Actions, line 3' })).toBeFocused()
  })

  test('shortcuts add a line, delete one, and leave text editing alone', async ({ page }) => {
    await openWith(page, { lines: 2 })
    const mod = await modifier(page)
    await sheet(page).getByLabel('Description, line 1').click()

    await page.keyboard.press(`${mod}+Enter`)
    await expect.poll(() => order(page)).toEqual([ITEMS[0], '', ITEMS[1]])
    await expect(sheet(page).getByLabel('Description, line 2')).toBeFocused()

    await page.keyboard.press(`${mod}+Shift+Backspace`)
    await expect.poll(() => order(page)).toEqual(ITEMS.slice(0, 2))
    await expect(page.getByTestId('toast')).toContainText('Line deleted')

    // Without Shift, the key deletes text as usual.
    const field = sheet(page).getByLabel('Description, line 1')
    await field.click()
    await field.press('End')
    await field.press(`${mod}+Backspace`)
    await expect.poll(() => order(page).then((values) => values.length)).toBe(2)

    // From outside the lines, the line goes at the end.
    await page.getByRole('heading', { name: 'Invoicer', exact: true }).click()
    await page.keyboard.press(`${mod}+Enter`)
    await expect.poll(() => order(page).then((values) => values.length)).toBe(3)
    await expect(sheet(page).getByLabel('Description, line 3')).toBeFocused()
  })

  test('Ctrl/⌘+P goes through Export PDF, and the shortcuts are listed', async ({ page }) => {
    await openWith(page)
    await page.keyboard.press(`${await modifier(page)}+p`)
    await expect(page.getByRole('dialog', { name: 'Save as PDF' })).toBeVisible()
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'More actions' }).click()
    await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click()
    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    await expect(dialog).toContainText('Delete the current line')
    await dialog.getByRole('button', { name: 'Done' }).click()
    await expect(dialog).toBeHidden()
  })

  test('the sheet being edited has the page margins at paper width', async ({ page }) => {
    await openWith(page)
    const padding = await sheet(page)
      .locator('article')
      .evaluate((article) => {
        const style = getComputedStyle(article)
        return [style.paddingLeft, style.paddingTop].map((value) => parseFloat(value))
      })
    // 16 mm and 15 mm at 96 px to the inch.
    expect(padding[0]).toBeCloseTo((16 * 96) / 25.4, 1)
    expect(padding[1]).toBeCloseTo((15 * 96) / 25.4, 1)
  })
})

test('the exported pages show no grips and keep the new order', async ({ page }) => {
  await openWith(page, { lines: 3 })
  await sheet(page).getByLabel('Description, line 1').click()
  await page.keyboard.press('Alt+ArrowDown')
  await expect.poll(() => order(page)).toEqual([ITEMS[1], ITEMS[0], ITEMS[2]])
  const paged = page.locator('[data-sheet="paged"]')
  await expect(paged.locator('[data-drag-handle]')).toHaveCount(0)
  await expect
    .poll(() =>
      page
        .locator('[data-print-root] [data-line-id]')
        .evaluateAll((lines) =>
          lines.map((line) => line.textContent?.match(/Service item \d/)?.[0]),
        ),
    )
    .toEqual([ITEMS[1], ITEMS[0], ITEMS[2]])
})
