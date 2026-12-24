import { defineConfig } from "drizzle-kit"
import { readFileSync } from "node:fs"

const sqlite = !/pg-core|columns\.pg/.test(readFileSync("src/core/db/columns.ts", "utf8"))
export default defineConfig({
  dialect: sqlite ? "sqlite" : "postgresql",
  casing: "snake_case",
  schema: ["./src/core/db/schema.ts", "./src/modules/*/*.table.ts"],
  out: sqlite ? "./migrations/sqlite" : "./migrations/pg",
})
