#!/usr/bin/env node
// Converts a generated SQLite project to PostgreSQL and copies its data.
// Usage: node to-postgres.mjs <project directory> <PostgreSQL URL> [--data <path to app.db>]
import { spawnSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { parseArgs } from "node:util"
import { generate } from "./generate.mjs"

const fail = (message) => {
  console.error(message)
  process.exit(1)
}
const { positionals: [dir, url], values } = parseArgs({ allowPositionals: true, options: { data: { type: "string" } } })
if (!dir || !url) fail("Usage: node to-postgres.mjs <project directory> <PostgreSQL URL> [--data <path to app.db>]")
const root = path.resolve(dir)
const at = (file) => path.join(root, file)
const starter = JSON.parse(readFileSync(at("starter.json"), "utf8"))
if (starter.options.db !== "sqlite" || !starter.options.backend) fail("This is not a SQLite project")
const data = path.resolve(values.data ?? at("data/app.db"))
if (!existsSync(data)) fail(`Data file not found: ${data}. Use --data to point to it`)
const git = spawnSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" })
if (git.status !== 0 || git.stdout.trim()) fail("Commit all changes first. This script replaces some files, and a clean commit lets you review or undo that")
const run = (command, args, env = {}) => {
  if (spawnSync(command, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } }).status !== 0) fail(`Command failed: ${command} ${args.join(" ")}`)
}

// 1. Generate a PostgreSQL version with the same options and take its database-related files
const options = { ...starter.options, db: "postgres" }
const temp = mkdtempSync(path.join(tmpdir(), "to-postgres-"))
generate(path.join(temp, "project"), options)
const files = ["apps/api/src/core/db/columns.ts", "apps/api/src/core/db/driver.ts", "apps/api/test/postgres.ts", "apps/api/vitest.config.ts", "deploy/dev.yaml", "compose.yaml", "scripts/dev.mjs", ".env.example", "docs/agents/database.md", "docs/deployment/README.md", "docs/deployment/docker.md", "docs/deployment/manual.md"]
for (const file of files) {
  mkdirSync(path.dirname(at(file)), { recursive: true })
  copyFileSync(path.join(temp, "project", file), at(file))
}
const versions = Object.fromEntries([...readFileSync(path.join(temp, "project/pnpm-workspace.yaml"), "utf8").matchAll(/^ {2}"?([^\s":]+)"?: (\S+)$/gm)].map((m) => [m[1], m[2]]))
rmSync(temp, { recursive: true, force: true })
const pkg = JSON.parse(readFileSync(at("apps/api/package.json"), "utf8"))
delete pkg.dependencies["@libsql/client"]
pkg.dependencies.pg = "catalog:"
pkg.devDependencies["@types/pg"] = "catalog:"
writeFileSync(at("apps/api/package.json"), `${JSON.stringify(pkg, null, 2)}\n`)
const workspace = readFileSync(at("pnpm-workspace.yaml"), "utf8")
writeFileSync(at("pnpm-workspace.yaml"), workspace.replace(/^ {2}"@types\/pg": .*\n/m, "").replace(/^ {2}"@libsql\/client": .*\n/m, `  "@types/pg": ${versions["@types/pg"]}\n  pg: ${versions.pg}\n`))
writeFileSync(at("starter.json"), `${JSON.stringify({ ...starter, options }, null, 2)}\n`)
rmSync(at("apps/api/migrations/sqlite"), { recursive: true, force: true })

// 2. Regenerate the migrations and create the tables
run("pnpm", ["install", "--no-frozen-lockfile"])
run("pnpm", ["db:generate", "--name", "init"])
run("pnpm", ["format"])
run("pnpm", ["cli", "migrate"], { DATABASE_URL: url })

// 3. Copy the data in one transaction; any failing row rolls everything back
const pg = createRequire(at("apps/api/package.json"))("pg")
const source = new DatabaseSync(data, { readOnly: true })
const client = new pg.Client({ connectionString: url })
await client.connect()
const quote = (name) => `"${name.replaceAll('"', '""')}"`
const tables = source.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '\\_\\_%' escape '\\'").all().map((r) => r.name)
// Referenced tables are written first
const ordered = []
const visit = (table, path = []) => {
  if (ordered.includes(table) || path.includes(table)) return
  for (const { table: parent } of source.prepare(`pragma foreign_key_list(${quote(table)})`).all()) if (parent !== table) visit(parent, [...path, table])
  ordered.push(table)
}
tables.forEach((t) => visit(t))
try {
  await client.query("begin")
  for (const table of ordered) {
    const { rows: columns } = await client.query("select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = $1", [table])
    if (!columns.length) throw new Error(`Table ${table} does not exist in PostgreSQL`)
    if ((await client.query(`select 1 from ${quote(table)} limit 1`)).rowCount) throw new Error(`Target table ${table} is not empty`)
    const types = new Map(columns.map((c) => [c.column_name, c.data_type]))
    const rows = source.prepare(`select * from ${quote(table)}`).all()
    for (const row of rows) {
      const names = Object.keys(row)
      const converted = names.map((name) => {
        const value = row[name]
        const type = types.get(name)
        if (!type) throw new Error(`${table}.${name} does not exist in PostgreSQL`)
        if (value === null) return null
        if (type === "boolean") return value === 1
        if (type.startsWith("timestamp")) return new Date(Number(value))
        return value // jsonb accepts JSON text as is
      })
      await client.query(`insert into ${quote(table)} (${names.map(quote).join(", ")}) values (${names.map((_, i) => `$${i + 1}`).join(", ")})`, converted)
    }
    const { rows: [{ n }] } = await client.query(`select count(*)::int as n from ${quote(table)}`)
    if (n !== rows.length) throw new Error(`${table} row count differs: ${rows.length} → ${n}`)
    console.log(`  ${table}  ${n} rows`)
  }
  await client.query("commit")
} catch (error) {
  await client.query("rollback")
  fail(`Copy failed, no data was written: ${error.message}`)
} finally {
  await client.end()
}
console.log(`
The data is now in PostgreSQL. The original app.db was not changed. Next:
  1. Review the replaced files with git diff and merge your own changes back in
  2. Set DATABASE_URL in .env
  3. pnpm verify`)
