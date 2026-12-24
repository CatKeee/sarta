const base = { backend: true, db: "sqlite", web: false, users: false, ai: false, example: true, redis: false, desktop: "none", docs: "none", mirror: false }
export const presets = {
  admin: { label: "Admin tool", hint: "API + admin console, SQLite, single process", options: { ...base } },
  site: { label: "Website", hint: "API + admin console + website and blog, SQLite", options: { ...base, web: true } },
  ai: { label: "AI app", hint: "website + user workspace + AI, PostgreSQL", options: { ...base, db: "postgres", web: true, users: true, ai: true, docs: "embedded" } },
  desktop: { label: "Desktop app", hint: "Tauri, purely local, no backend", options: { ...base, backend: false, example: false, desktop: "tauri" } },
}

/** Checks that the combination is valid and fills in options that depend on each other */
export function complete(input) {
  const o = { ...input }
  const oneOf = (key, list) => {
    if (!list.includes(o[key])) throw new Error(`${key} must be one of ${list.join(" / ")}`)
  }
  oneOf("db", ["sqlite", "postgres"])
  oneOf("desktop", ["none", "tauri", "electron"])
  oneOf("docs", ["none", "embedded", "standalone"])
  if (!o.backend) {
    if (o.desktop === "none") throw new Error("Without a backend you must choose a desktop app")
    Object.assign(o, { web: false, users: false, ai: false, example: false, redis: false, docs: "none" })
  }
  if (o.docs === "embedded" && !o.web) throw new Error("Embedded docs need the website; choose standalone docs instead")
  return o
}

/** Every flag the template's #if markers can use */
export function flags(o) {
  const desktop = o.desktop !== "none"
  return {
    backend: o.backend,
    sqlite: o.backend && o.db === "sqlite",
    postgres: o.backend && o.db === "postgres",
    redis: o.redis,
    web: o.web,
    users: o.users,
    ai: o.ai,
    posts: o.example,
    desktop,
    tauri: o.desktop === "tauri",
    electron: o.desktop === "electron",
    /** Release management and auto-update */
    releases: desktop && o.backend,
    updates: desktop && o.backend,
    /** Desktop sign-in goes through the website's sign-in page */
    login: desktop && o.web && o.users,
    "docs-embedded": o.docs === "embedded",
    "docs-site": o.docs === "standalone",
    mirror: !!o.mirror,
  }
}

export function describe(o) {
  if (!o.backend) return `  Local desktop app (${o.desktop})`
  const on = (v) => (v ? "yes" : "no")
  return [
    `  Database: ${o.db}${o.redis ? " + Redis" : ""}`,
    `  Website: ${on(o.web)}, users: ${on(o.users)}, AI: ${on(o.ai)}, example: ${on(o.example)}`,
    `  Desktop: ${o.desktop}, docs: ${o.docs}`,
  ].join("\n")
}
