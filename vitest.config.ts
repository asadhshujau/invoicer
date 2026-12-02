import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          // Domain tests run without a DOM, so any browser API use there fails loudly.
          test: { name: 'domain', environment: 'node', include: ['src/domain/**/*.test.ts'] },
        },
        {
          extends: true,
          test: {
            name: 'app',
            environment: 'jsdom',
            include: ['src/**/*.test.ts'],
            exclude: ['src/domain/**'],
          },
        },
      ],
    },
  }),
)
