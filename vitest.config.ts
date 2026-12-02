import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          // Domain tests run without a DOM, so any browser API use there fails loudly. They run
          // in the Maldives time zone (UTC+5) so a date taken from UTC by mistake shows up.
          test: {
            name: 'domain',
            environment: 'node',
            include: ['src/domain/**/*.test.ts'],
            env: { TZ: 'Indian/Maldives' },
          },
        },
        {
          extends: true,
          test: {
            name: 'app',
            environment: 'jsdom',
            include: ['src/**/*.test.ts'],
            exclude: ['src/domain/**'],
            // An in-memory IndexedDB (tests that touch storage start a fresh one) and object URLs.
            setupFiles: ['test/setup.ts'],
            unstubGlobals: true,
          },
        },
      ],
    },
  }),
)
