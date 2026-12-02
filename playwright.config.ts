import { defineConfig, devices } from '@playwright/test'

const port = 4173

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
  },
  // Phone first: Android Chrome is the primary device. Then the cross-browser pass in
  // WebKit (Safari's engine) and Firefox, which runs its own spec only. Firefox runs when
  // E2E_FIREFOX=1: Playwright's Firefox build does not start on every machine (it does
  // not on macOS 27 as of 2026-12-03), and a browser that cannot start says nothing.
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testMatch: 'browsers.spec.ts' },
    ...(process.env.E2E_FIREFOX
      ? [{ name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: 'browsers.spec.ts' }]
      : []),
  ],
  // Tests run against the production build, the same files GitHub Pages serves.
  webServer: {
    command: `npx vite build && npx vite preview --port ${port} --strictPort`,
    port,
    reuseExistingServer: !process.env.CI,
  },
})
