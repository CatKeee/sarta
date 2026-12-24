import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { parseEnv } from "node:util"
import pg from "pg"

/** Creates a temporary database on the development server and drops it afterwards; development data is never touched */
const root = path.resolve(import.meta.dirname, "../../..")
const enabled = /pg-core|columns\.pg/.test(
  readFileSync(path.join(root, "apps/api/src/core/db/columns.ts"), "utf8"),
)
const file = path.join(root, ".env")
const server =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL ||
  (existsSync(file) && parseEnv(readFileSync(file, "utf8")).DATABASE_URL) ||
  "postgres://postgres:postgres@localhost:5432/app"
const name = (process.env.APP_TEST_DB ??= `app_test_${process.pid}`)
const target = new URL(server)
target.pathname = `/${name}`
export const testDatabase = enabled ? target.href : ""

const run = async (sql: string) => {
  const client = new pg.Client({ connectionString: server })
  await client.connect()
  await client.query(sql).finally(() => client.end())
}
export async function setup() {
  if (enabled) await run(`create database ${name}`)
}
export async function teardown() {
  if (enabled) await run(`drop database ${name} with (force)`)
}
