import { drizzle } from "drizzle-orm/node-postgres"
import { migrate as runMigrations } from "drizzle-orm/node-postgres/migrator"
import pg from "pg"
import { env } from "../env.ts"

const url = env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/app"
const pool = new pg.Pool({ connectionString: url, max: 20 })
// pg reports dropped idle connections here; unhandled, they would end the process
pool.on("error", () => {})
export const db = drizzle({ client: pool, casing: "snake_case" })

export async function migrate(folder: string) {
  const lock = await pool.connect()
  try {
    // When several replicas start together, only one runs the migrations
    await lock.query("select pg_advisory_lock(727274)")
    await runMigrations(db, { migrationsFolder: folder })
  } finally {
    await lock.query("select pg_advisory_unlock(727274)").catch(() => {})
    lock.release()
  }
}
export const closeDb = () => pool.end()
/** Number of affected rows from a result */
export const affected = (result: { rowCount: number | null }) => result.rowCount ?? 0
