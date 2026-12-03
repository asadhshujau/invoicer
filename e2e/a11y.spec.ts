import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { buildPdfFile, openInstalled, openWith, savePdfFile, serveBuild } from './helpers'

// The accessibility scan (Phase 9, PLAN.md §8): axe-core against WCAG 2.2 A and AA, in
// each state of the app a person meets, at phone size and on a computer, in light and
// dark. No serious or critical issue may remain.

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function scan(page: Page, state: string) {
  // Animations finished, so colours are read as they settle.
  await page.waitForTimeout(250)
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze()
  const serious = results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => ({
      state,
      rule: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
    }))
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([])
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme })

    test('a blank invoice on a first visit', async ({ page }) => {
      await page.goto('./')
      await expect(page.getByTestId('sheet')).toBeVisible()
      await scan(page, 'blank')
    })

    test('a filled-in, partly paid invoice', async ({ page }) => {
      await openWith(page, { lines: 4, payments: [['2026-12-02', 10_000]] })
      await scan(page, 'filled')
    })

    test('the settings', async ({ page, isMobile }) => {
      await openWith(page)
      if (isMobile) {
        await page.getByRole('banner').getByRole('button', { name: 'Settings' }).click()
        await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
      }
      await scan(page, 'settings')
    })

    test('the menus and the line menu', async ({ page }) => {
      await openWith(page)
      await page.getByRole('button', { name: 'More actions' }).click()
      await expect(page.getByRole('menu')).toBeVisible()
      await scan(page, 'overflow menu')
      await page.keyboard.press('Escape')
      await page.getByTestId('sheet').getByRole('button', { name: 'Actions, line 1' }).click()
      await expect(page.getByRole('menu')).toBeVisible()
      await scan(page, 'line menu')
    })

    test('the New invoice dialog', async ({ page, isMobile }) => {
      await openWith(page)
      if (isMobile) {
        await page.getByRole('button', { name: 'More actions' }).click()
        await page.getByRole('menuitem', { name: 'New invoice' }).click()
      } else {
        await page.getByRole('banner').getByRole('button', { name: 'New', exact: true }).click()
      }
      await expect(page.getByRole('dialog')).toBeVisible()
      await scan(page, 'new invoice dialog')
    })

    test('the invoice list, the saved lists, and a deleted invoice', async ({ page, isMobile }) => {
      await openWith(page, { lines: 8, payments: [['2026-12-02', 10_000]] })
      await buildPdfFile(page, isMobile)
      await savePdfFile(page, isMobile)
      await page.keyboard.press('Escape')
      await page.getByRole('banner').getByRole('button', { name: 'Invoices' }).click()
      await expect(page.getByRole('dialog', { name: 'Invoices' })).toBeVisible()
      await scan(page, 'invoice list')
      await page.getByRole('button', { name: 'Actions, INV-0007' }).click()
      await page.getByRole('menuitem', { name: 'Delete' }).click()
      await expect(page.getByRole('dialog', { name: 'Invoices' })).toContainText('deleted')
      await scan(page, 'deleted invoice')
      await page.keyboard.press('Escape')
      await page.getByTestId('sheet').getByRole('button', { name: 'Add saved item' }).click()
      await expect(page.getByRole('searchbox', { name: 'Search saved items' })).toBeVisible()
      await scan(page, 'saved items')
    })

    test('the PDF export sheet, and Preview on a phone', async ({ page, isMobile }) => {
      await openWith(page, { lines: 3 })
      if (isMobile) {
        await page.getByTestId('bottom-bar').getByRole('radio', { name: 'Preview' }).click()
        await scan(page, 'preview')
      }
      await buildPdfFile(page, isMobile)
      await scan(page, 'export sheet')
    })

    test('the update toast', async ({ page }) => {
      const served = await serveBuild()
      try {
        await openInstalled(page, served.url)
        await served.publishNewVersion(page)
        await expect(page.getByTestId('update-toast')).toBeVisible()
        await scan(page, 'update toast')
      } finally {
        await served.close()
      }
    })

    test('the keyboard shortcuts and the undo toast', async ({ page, isMobile }) => {
      await openWith(page, { lines: 2 })
      await page.getByTestId('sheet').getByRole('button', { name: 'Actions, line 1' }).click()
      await page.getByRole('menuitem', { name: /Delete line/ }).click()
      await expect(page.getByTestId('toast')).toBeVisible()
      await scan(page, 'undo toast')
      if (!isMobile) {
        await page.getByRole('button', { name: 'More actions' }).click()
        await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click()
        await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
        await scan(page, 'shortcuts dialog')
      }
    })
  })
}

test('Tab reaches every choice in the settings, and the arrow keys pick within it', async ({
  page,
  isMobile,
}) => {
  await openWith(page)
  const settings = isMobile
    ? page.getByRole('dialog', { name: 'Settings' })
    : page.getByRole('complementary', { name: 'Settings' })
  if (isMobile) await page.getByRole('banner').getByRole('button', { name: 'Settings' }).click()
  await expect(settings).toBeVisible()

  const groups = await settings.getByRole('radiogroup').count()
  expect(groups).toBeGreaterThan(0)
  await settings.getByRole('radio').first().focus()
  const reached = new Set<string>()
  for (let step = 0; step < 60; step++) {
    const group = await page.evaluate(() => {
      const radiogroup = document.activeElement?.closest('[role="radiogroup"]')
      if (!radiogroup) return null
      return [...document.querySelectorAll('[role="radiogroup"]')].indexOf(radiogroup).toString()
    })
    if (group !== null) reached.add(group)
    await page.keyboard.press('Tab')
  }
  expect(reached.size).toBe(groups)

  // The colour swatches: Tab lands on the chosen one, an arrow key picks the next.
  await settings.getByRole('radio', { name: 'Classic' }).focus()
  await page.keyboard.press('Tab')
  await expect(settings.getByRole('radio', { name: 'Indigo' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(settings.getByRole('radio', { name: 'Ocean' })).toBeChecked()
})
