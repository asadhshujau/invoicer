import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Relative paths keep the build working from any folder or domain.
  base: './',
  plugins: [vue(), tailwindcss()],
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
