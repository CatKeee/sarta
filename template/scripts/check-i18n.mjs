// Checks messages in every language: matching keys and placeholders, no empty values, and text for every error and permission code
import { existsSync, globSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const dir = path.join(root, "packages/i18n/src/messages")
const locales = readdirSync(dir).filter((d) => !d.startsWith("."))
const problems = []
const flatten = (value, prefix = "") =>
  typeof value === "string"
    ? [[prefix, value]]
    : Object.entries(value).flatMap(([k, v]) => flatten(v, prefix ? `${prefix}.${k}` : k))
const load = (locale) =>
  new Map(
    readdirSync(path.join(dir, locale))
      .filter((f) => f.endsWith(".json"))
      .flatMap((f) => flatten(JSON.parse(readFileSync(path.join(dir, locale, f), "utf8")), f.slice(0, -5))),
  )
const placeholders = (text) =>
  [...new Set([...text.matchAll(/\{\s*(\w+)/g)].map((m) => m[1]).filter((w) => !/^\d+$/.test(w)))]
    .sort()
    .join(",")

const all = new Map(locales.map((l) => [l, load(l)]))
const base = "en"
const main = all.get(base)
for (const [locale, messages] of all) {
  for (const [key, text] of messages) {
    if (!text.trim()) problems.push(`${locale}: ${key} is empty`)
    if (locale === base) continue
    if (!main.has(key)) problems.push(`${locale}: extra key ${key} (not in ${base})`)
    else if (main.get(key).includes("{")) {
      const names = placeholders(main.get(key))
      const own = new Set(placeholders(text).split(","))
      for (const name of names.split(","))
        if (!own.has(name)) problems.push(`${locale}: ${key} is missing placeholder {${name}}`)
    }
  }
  if (locale !== base)
    for (const key of main.keys()) if (!messages.has(key)) problems.push(`${locale}: missing ${key}`)
}

const need = (key, where) => main.has(key) || problems.push(`Missing message ${key} (${where})`)
const source = (pattern) =>
  globSync(pattern, { cwd: root })
    .filter((f) => !/node_modules|\.test\.|\.gen\./.test(f))
    .map((f) => [f, readFileSync(path.join(root, f), "utf8")])
for (const [file, text] of source("{apps/api/src,packages/contract/src}/**/*.ts")) {
  for (const [, code] of text.matchAll(/appError\(\s*"([A-Z_]+)"/g)) need(`errors.${code}`, file)
  for (const [, code] of text.matchAll(/^\s*(?:\.errors\(\{ )?([A-Z][A-Z_]{4,}): \{ status/gm))
    need(`errors.${code}`, file)
  for (const [, key] of text.matchAll(/dashboardStats\.push\([\s\S]*?key: "(\w+)"/g))
    need(`dashboard.stats.${key}`, file)
  for (const [, key] of text.matchAll(/todayStats\.push\([\s\S]*?key: "(\w+)"/g))
    need(`workbench.today.${key}`, file)
}
if (existsSync(path.join(root, "packages/contract"))) {
  const { permissionGroups, settings } = await import(path.join(root, "packages/contract/src/index.ts"))
  for (const code of Object.values(permissionGroups).flat()) {
    const [resource, action] = code.split(":")
    need(`permissions.resources.${resource}`, code)
    need(`permissions.actions.${action}`, code)
  }
  for (const [key, def] of Object.entries(settings)) {
    if (def.input === "custom") continue
    need(`settings.fields.${key}`, "setting")
    need(`settings.groups.${def.group}`, "settings group")
  }
}
console.log(
  problems.length
    ? [...new Set(problems)].join("\n")
    : `Messages OK: ${locales.length} languages, ${main.size} messages`,
)
process.exit(problems.length ? 1 : 0)
