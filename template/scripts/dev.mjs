// pnpm dev: the first run creates .env and the migrations, then every service starts (desktop: pnpm dev:desktop)
import { spawn, spawnSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { existsSync, readdirSync, readFileSync, watch, writeFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
process.chdir(root)
const shell = process.platform === "win32"
const run = (command, args) => {
  if (spawnSync(command, args, { stdio: "inherit", shell }).status !== 0) process.exit(1)
}
const gen = () => run("node", ["scripts/gen.mjs"])

gen()
if (!existsSync(".env")) {
  const env = readFileSync(".env.example", "utf8")
    .replace(/^APP_SECRET=.*$/m, `APP_SECRET=${randomBytes(32).toString("hex")}`)
    .replace(/^DATABASE_URL=.*$/m, "DATABASE_URL=postgres://postgres:postgres@localhost:5432/app")
  // The template supports both databases; SQLite is the default
  const sqlite = readFileSync("apps/api/src/core/db/columns.ts", "utf8").includes("columns.sqlite")
  writeFileSync(".env", sqlite ? env.replace(/^DATABASE_URL=.*$/m, "DATABASE_URL=") : env, { mode: 0o600 })
  console.log("Created .env")
}
process.loadEnvFile(".env")
const pg = /pg-core|columns\.pg/.test(readFileSync("apps/api/src/core/db/columns.ts", "utf8"))
const migrations = path.join("apps/api/migrations", pg ? "pg" : "sqlite")
if (!existsSync(migrations) || !readdirSync(migrations).length) run("pnpm", ["db:generate", "--name", "init"])
// #if postgres
if (pg) {
  // When no local PostgreSQL is reachable, start a development database with Docker
  const { connect } = await import("node:net")
  const url = new URL(
    process.env.DATABASE_URL || /^DATABASE_URL=(.+)$/m.exec(readFileSync(".env", "utf8"))?.[1],
  )
  const reachable = await new Promise((resolve) => {
    const socket = connect(Number(url.port || 5432), url.hostname, () => (socket.end(), resolve(true)))
    socket.on("error", () => resolve(false))
  })
  if (!reachable)
    run("docker", ["compose", "--env-file", ".env", "-f", "deploy/dev.yaml", "up", "-d", "--wait"])
}
// #endif

// Regenerate the indexes when modules or message files are added or removed
for (const dir of ["packages/contract/src/modules", "apps/api/src/modules", "packages/i18n/src/messages"]) {
  if (!existsSync(dir)) continue
  let timer
  watch(dir, { recursive: true }, (event) => {
    if (event !== "rename") return
    clearTimeout(timer)
    timer = setTimeout(gen, 200)
  })
}
const child = spawn("pnpm", ["exec", "turbo", "dev", "--filter=!@app/desktop*", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell,
})
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal))
child.on("exit", (code) => process.exit(code ?? 0))
