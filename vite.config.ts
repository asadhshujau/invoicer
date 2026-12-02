import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative paths keep the build working from any folder or domain.
  base: './',
  plugins: [
    vue(),
    tailwindcss(),
    // Offline and install (PLAN.md §4.9, §5.6). Every built file is precached, so the app
    // fetches nothing at runtime. A new version waits for the update toast (useAppUpdate).
    VitePWA({
      registerType: 'prompt',
      // Registered by useAppUpdate, which owns what happens when a version arrives.
      injectRegister: false,
      manifest: {
        id: './',
        name: 'Invoicer',
        short_name: 'Invoicer',
        description: 'Make invoices on your phone or computer. Your data stays in this browser.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        // The light canvas, as in index.html's theme-color; the page's own meta tags take
        // over once it has loaded, in either theme.
        background_color: '#f3f4f6',
        theme_color: '#f3f4f6',
        categories: ['business', 'productivity'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Everything, including the PDF code that loads only when exporting and every
        // font subset (names and addresses can use any Latin letter).
        globPatterns: ['**/*.{html,js,css,woff2,svg,png,webmanifest}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: [
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      // jsPDF's optional extras, used only by its .html() and SVG features, which the app
      // never calls. Pointing them at an empty module keeps ~380 kB out of the build.
      ...['html2canvas', 'dompurify', 'canvg'].map((name) => ({
        find: new RegExp(`^${name}$`),
        replacement: fileURLToPath(new URL('./src/stubs/unused.ts', import.meta.url)),
      })),
    ],
  },
})
