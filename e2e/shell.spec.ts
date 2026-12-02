import { expect, test } from '@playwright/test'

test('app shell loads with bundled fonts and no third-party requests', async ({
  page,
  baseURL,
}) => {
  const origin = new URL(baseURL ?? '').origin
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && url.origin !== origin) foreign.push(request.url())
  })

  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1, name: 'Invoicer' })).toBeVisible()

  const interLoaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].some(
      (face) => face.family.replaceAll('"', '') === 'Inter Variable' && face.status === 'loaded',
    )
  })
  expect(interLoaded).toBe(true)

  expect(foreign).toEqual([])
})

test('no sideways scrolling', async ({ page }) => {
  await page.goto('./')
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBe(0)
})
