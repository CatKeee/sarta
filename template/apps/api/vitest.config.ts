import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { defineConfig } from "vitest/config"
// #if postgres
import { testDatabase } from "./test/postgres.ts"
// #endif

// Each run uses a fresh temporary directory and database
export default defineConfig({
  test: {
    fileParallelism: false,
    isolate: false,
    // #if postgres
    globalSetup: "./test/postgres.ts",
    // #endif
    env: {
      NODE_ENV: "test",
      APP_SECRET: "test-secret-test-secret-test-secret-00",
      DATA_DIR: mkdtempSync(path.join(tmpdir(), "app-test-")),
      // #if postgres
      DATABASE_URL: testDatabase,
      // #endif
      // #if releases
      RELEASE_TOKEN: "release-token-release-token-release-0",
      // #endif
      CONSOLE_DIST: "/nonexistent",
    },
  },
})
