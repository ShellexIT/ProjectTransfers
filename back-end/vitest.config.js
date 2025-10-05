import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Test environment (equivalent to Jest's testEnvironment: 'node')
    environment: 'node',
    
    // Test file patterns (equivalent to Jest's testMatch)
    include: [
      '**/__tests__/**/*.js',
      '**/?(*.)+(spec|test).js'
    ],
    
    // Coverage settings
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      reportsDirectory: 'coverage',
      include: [
        '**/*.js'
      ],
      exclude: [
        '**/node_modules/**',
        '**/coverage/**',
        'vitest.config.js',
        '**/*.test.js',
        '**/*.spec.js'
      ]
    },
    
    // Setup files (equivalent to Jest's setupFilesAfterEnv)
    setupFiles: ['./tests/setup.js'],
    
    // Clear mocks between tests
    clearMocks: true,
    
    // Timeout for tests (equivalent to Jest's testTimeout)
    testTimeout: 10000,
    
    // Global test APIs (to make describe, it, expect available without imports)
    globals: true
  }
});