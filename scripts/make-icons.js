// Renders the app's icons to PNG for the web app manifest (PLAN.md §5.6), with the
// Chromium that Playwright already installs for the end-to-end tests. The PNGs are
// committed; run this again only when the artwork changes:
//
//   node scripts/make-icons.js
//
// "any" icons are the favicon on a transparent background. "maskable" icons fill the
// square so Android can crop them to its own shape; their artwork stays inside the
// central 80% circle that every shape keeps.
import { readFile } from 'node:fs/promises'
import { fileURLToPath, URL } from 'node:url'
import { chromium } from '@playwright/test'

const root = fileURLToPath(new URL('..', import.meta.url))
const sources = {
  any: await readFile(`${root}public/favicon.svg`, 'utf8'),
  maskable: await readFile(`${root}scripts/icons/maskable.svg`, 'utf8'),
}
const outputs = [
  { source: 'any', size: 192, file: 'icon-192.png' },
  { source: 'any', size: 512, file: 'icon-512.png' },
  { source: 'maskable', size: 192, file: 'maskable-192.png' },
  { source: 'maskable', size: 512, file: 'maskable-512.png' },
]

const browser = await chromium.launch()
try {
  for (const { source, size, file } of outputs) {
    const page = await browser.newPage({ viewport: { width: size, height: size } })
    const svg = sources[source].replace('<svg ', `<svg width="${size}" height="${size}" `)
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`,
    )
    await page.screenshot({ path: `${root}public/icons/${file}`, omitBackground: true })
    await page.close()
  }
} finally {
  await browser.close()
}
