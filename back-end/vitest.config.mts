import { defineConfig } from "vitest/config";

export default defineConfig({
  //bundle external deps as part of Docker test env.
  ssr: {
    noExternal: ["helmet", "validator", "docx"]
  },
  test: {
    globals: true,
    environment: "node",
    env: {
      RESEND_API_KEY: "re_dummy_api_key",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html", "lcov"],
      reportsDirectory: "./coverage",
    },
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true
      }
    },
    testTimeout: 10000,
    hookTimeout: 10000
  },
});