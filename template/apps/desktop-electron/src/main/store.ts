import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { app, safeStorage } from "electron"

/** Run in order; only ever append. Add an entry at the end for a new table */
const migrations = ["create table kv (key text primary key, value text not null) strict"]

let database: DatabaseSync | undefined
/** Local database in the user data directory */
export function db(): DatabaseSync {
  if (database) return database
  const d = new DatabaseSync(path.join(app.getPath("userData"), "app.db"))
  d.exec("pragma journal_mode = wal; pragma foreign_keys = on")
  const { user_version: done } = d.prepare("pragma user_version").get() as { user_version: number }
  for (const [i, sql] of migrations.entries())
    if (i >= done) d.exec(`begin; ${sql}; pragma user_version = ${i + 1}; commit`)
  return (database = d)
}

export const getValue = (key: string) =>
  (db().prepare("select value from kv where key = ?").get(key) as { value: string } | undefined)?.value
export function setValue(key: string, value: string | null) {
  if (value === null) db().prepare("delete from kv where key = ?").run(key)
  else
    db()
      .prepare("insert into kv values (?, ?) on conflict (key) do update set value = excluded.value")
      .run(key, value)
}

/** Sensitive values are encrypted with the system keychain before being stored */
export async function getSecret(key: string): Promise<string | null> {
  const value = getValue(key)
  return value ? (await safeStorage.decryptStringAsync(Buffer.from(value, "base64"))).result : null
}
export async function setSecret(key: string, value: string | null) {
  if (value !== null && !(await safeStorage.isAsyncEncryptionAvailable()))
    throw new Error("SECURE_STORAGE_UNAVAILABLE")
  setValue(key, value === null ? null : (await safeStorage.encryptStringAsync(value)).toString("base64"))
}

// #if updates
/** Random client ID, only used to decide whether this client is in a staged rollout */
export function clientId() {
  const saved = getValue("client-id")
  if (saved) return saved
  const id = crypto.randomUUID()
  setValue("client-id", id)
  return id
}
// #endif
