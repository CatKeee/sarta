import { settings as defs, type PublicSettings, type SettingKey, type SettingValue } from "@app/contract"
import { inArray } from "drizzle-orm"
import { cache } from "./cache.ts"
import { decrypt, encrypt } from "./crypto.ts"
import { db } from "./db/index.ts"
import { settings as table } from "./db/schema.ts"
import { appError } from "./errors.ts"
import { logger } from "./logger.ts"

const CACHE_KEY = "settings"
type Raw = Record<string, unknown>

/** The cache still holds ciphertext, so secrets never reach Redis in plain text */
async function raw(): Promise<Raw> {
  const hit = await cache.get<Raw>(CACHE_KEY)
  if (hit) return hit
  const rows = await db.select().from(table)
  const values = Object.fromEntries(rows.map((r) => [r.key, r.value]))
  await cache.set(CACHE_KEY, values, 60)
  return values
}

function read(key: SettingKey, values: Raw): unknown {
  const def = defs[key]
  const stored = values[key]
  if (stored === undefined) return def.default
  try {
    return def.schema.parse(def.secret ? JSON.parse(decrypt(stored as string)) : stored)
  } catch (error) {
    // APP_SECRET changed, or the setting's format did: use the default rather than take the whole service down
    logger.warn({ key, err: error }, "Could not read the setting, using its default")
    return def.default
  }
}

export async function getSetting<K extends SettingKey>(key: K): Promise<SettingValue<K>> {
  return read(key, await raw()) as SettingValue<K>
}

const keys = Object.keys(defs) as SettingKey[]
export async function publicSettings(): Promise<PublicSettings> {
  const values = await raw()
  return Object.fromEntries(
    keys.filter((k) => defs[k].public).map((k) => [k, read(k, values)]),
  ) as PublicSettings
}

/** For the settings page: secrets only report whether they are set; custom settings belong to their own page */
export async function adminSettings() {
  const values = await raw()
  const visible = keys.filter((k) => defs[k].input !== "custom")
  return {
    values: Object.fromEntries(visible.filter((k) => !defs[k].secret).map((k) => [k, read(k, values)])),
    secrets: Object.fromEntries(
      visible.filter((k) => defs[k].secret).map((k) => [k, values[k] !== undefined]),
    ),
  }
}

export async function updateSettings(input: Record<string, unknown>) {
  const remove: string[] = []
  const write: { key: string; value: unknown }[] = []
  for (const [key, value] of Object.entries(input)) {
    const def = defs[key as SettingKey]
    if (!def) throw appError("BAD_REQUEST", undefined, { key })
    if (value === null) {
      remove.push(key)
      continue
    }
    const parsed = def.schema.safeParse(value)
    if (!parsed.success) throw appError("SETTING_INVALID", 422, { key })
    write.push({ key, value: def.secret ? encrypt(JSON.stringify(parsed.data)) : parsed.data })
  }
  await db.transaction(async (tx) => {
    if (remove.length) await tx.delete(table).where(inArray(table.key, remove))
    for (const row of write)
      await tx
        .insert(table)
        .values(row)
        .onConflictDoUpdate({ target: table.key, set: { value: row.value, updatedAt: new Date() } })
  })
  await cache.del(CACHE_KEY)
}
