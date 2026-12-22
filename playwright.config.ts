import { defineConfig } from '@playwright/test'

// Extension E2E: Chromium only (Playwright cannot load Firefox/Safari extensions).
// Requires a build first: `pnpm build:chrome`. See CONTRIBUTING.md.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
})
