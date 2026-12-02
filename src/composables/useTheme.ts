import { watchEffect } from 'vue'
import { useUiStore } from '@/stores/ui'

/**
 * Applies the theme to the page (PLAN.md §4.10): a chosen theme sets data-theme on <html>
 * and the stylesheet does the rest; following the system needs nothing set. The browser's
 * bar colour (theme-color) follows too. Call once, in the root component.
 */
export function useTheme(): void {
  const ui = useUiStore()
  const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map(
    (meta) => ({ meta, content: meta.content, media: meta.media }),
  )

  watchEffect(() => {
    const theme = ui.theme
    const root = document.documentElement
    if (theme === 'system') delete root.dataset.theme
    else root.dataset.theme = theme

    // Each tag is written for one scheme; a chosen theme makes its tag the only one in use.
    const chosen = metas.find((entry) => entry.media.includes(theme))
    for (const entry of metas) {
      entry.meta.media = theme === 'system' ? entry.media : ''
      entry.meta.content = theme === 'system' ? entry.content : (chosen ?? entry).content
    }
  })
}
