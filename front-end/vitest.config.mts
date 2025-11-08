import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'url'

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['**/*.{test,spec}.{ts,tsx,js,jsx}'],

    // only here to not bail if there are no tests
    passWithNoTests: true,

    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{ts,tsx,js,jsx}'],
      exclude: ['**/node_modules/**','**/coverage/**']
    },

    // if we plan to add global test setup later, uncomment:
    // setupFiles: ['./tests/setup.ts'],
  },

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
