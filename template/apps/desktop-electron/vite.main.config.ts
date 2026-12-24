// #if updates
import { createRequire } from "node:module"
// #endif
import { defineConfig } from "vite"

export default defineConfig({
  // #if updates
  // Use the CommonJS entry: the ESM one loses import.meta.url when bundled
  resolve: { alias: { "electron-sparkle": createRequire(import.meta.url).resolve("electron-sparkle") } },
  // #endif
  build: { rolldownOptions: { output: { entryFileNames: "[name].cjs" } } },
})
