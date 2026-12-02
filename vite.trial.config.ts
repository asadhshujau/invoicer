import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { mergeConfig, type Plugin } from 'vite'
import base from './vite.config.ts'

// Builds only the Phase 5 PDF trial page (PLAN.md §7) into dist-trial/, for the
// hand-run trial deploy. The app's own build never includes it.

const trialFile = (name: string): string =>
  fileURLToPath(new URL(`./trial/${name}`, import.meta.url))

/** The manifest and its icons, copied as they are so the manifest's paths stay right. */
function copyManifest(): Plugin {
  return {
    name: 'trial-manifest',
    generateBundle() {
      for (const name of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png']) {
        this.emitFile({
          type: 'asset',
          fileName: `trial/${name}`,
          source: readFileSync(trialFile(name)),
        })
      }
    },
  }
}

export default mergeConfig(base, {
  plugins: [copyManifest()],
  build: {
    outDir: 'dist-trial',
    emptyOutDir: true,
    rollupOptions: { input: trialFile('index.html') },
  },
})
