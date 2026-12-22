import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Mirrors Plasmo's "~*" -> "src/*" path alias (so "~types" -> "src/types").
  resolve: { alias: [{ find: /^~(.*)$/, replacement: resolve(__dirname, 'src') + '/$1' }] },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/lib/**', 'src/adapters/**', 'src/background/**'],
      // use-profile.ts is thin React glue covered by the Playwright E2E suite, not unit tests.
      exclude: ['src/**/*.test.ts', 'src/lib/use-profile.ts'],
      thresholds: { lines: 80 },
    },
  },
})
