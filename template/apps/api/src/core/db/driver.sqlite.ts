import { mkdirSync } from "node:fs"
import path from "node:path"
import { createClient, type Client } from "@libsql/client"
import { drizzle } from "drizzle-orm/libsql"
import { migrate as runMigrations } from "drizzle-orm/libsql/migrator"
import { env } from "../env.ts"

/**
 * SQLite allows one writer at a time. A transaction holds the write lock across its awaits, and other writes fail meanwhile,
 * so we queue in-process: writes outside a transaction wait until it ends.
 * Note: inside a transaction always use the tx you are given. Writing through the global db waits until it times out.
 */
function serializeWrites(client: Client): Client {
  let tail = Promise.resolve()
  const acquire = async () => {
    const before = tail
    let release = () => {}
    tail = new Promise<void>((resolve) => (release = resolve))
    let timer: NodeJS.Timeout | undefined
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new Error(
              "Timed out waiting for the database write lock. Is the global db used inside a transaction?",
            ),
          ),
        15_000,
      )
    })
    try {
      await Promise.race([before, timeout])
    } catch (error) {
      void before.then(release)
      throw error
    } finally {
      clearTimeout(timer)
    }
    return release
  }
  const isRead = (sql: string) => /^\s*(select|pragma|explain)\b/i.test(sql)
  return new Proxy(client, {
    get(target, prop) {
      if (prop === "execute")
        return async (...args: [never]) => {
          const statement = args[0] as string | { sql: string }
          if (isRead(typeof statement === "string" ? statement : statement.sql))
            return target.execute(...args)
          const release = await acquire()
          try {
            return await target.execute(...args)
          } finally {
            release()
          }
        }
      if (prop === "batch" || prop === "migrate" || prop === "executeMultiple")
        return async (...args: never[]) => {
          const release = await acquire()
          try {
            return await (target[prop] as (...a: never[]) => Promise<unknown>).apply(target, args)
          } finally {
            release()
          }
        }
      if (prop === "transaction")
        return async (...args: never[]) => {
          const release = await acquire()
          try {
            const tx = await target.transaction(...args)
            return new Proxy(tx, {
              get(t, p) {
                const value = Reflect.get(t, p, t)
                if (p === "commit" || p === "rollback")
                  return () => (value as () => Promise<void>).call(t).finally(release)
                if (p === "close")
                  return () => {
                    t.close()
                    release()
                  }
                return typeof value === "function" ? value.bind(t) : value
              },
            })
          } catch (error) {
            release()
            throw error
          }
        }
      const value = Reflect.get(target, prop, target)
      return typeof value === "function" ? value.bind(target) : value
    },
  })
}

const url = env.DATABASE_URL || `file:${path.join(env.DATA_DIR, "app.db")}`
if (url.startsWith("file:")) mkdirSync(path.dirname(url.slice(5)), { recursive: true })
const client = serializeWrites(createClient({ url, timeout: 5000 }))
export const db = drizzle({ client, casing: "snake_case" })

export async function migrate(folder: string) {
  await client.execute("PRAGMA journal_mode = WAL")
  await runMigrations(db, { migrationsFolder: folder })
}
export const closeDb = async () => client.close()
/** Number of affected rows from a result */
export const affected = (result: { rowsAffected: number }) => result.rowsAffected
