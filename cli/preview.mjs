// Runs a generated project and keeps it in sync while you edit template/ or cli/.
// Usage: node preview.mjs [admin|site|ai|desktop] [generator options]   e.g. node preview.mjs site --ai
import { spawn, spawnSync } from "node:child_process"
import { createHash, randomBytes } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, watch, writeFileSync } from "node:fs"
import { connect } from "node:net"
import { tmpdir } from "node:os"
import path from "node:path"
import { ignored } from "./generate.mjs"
import { presets } from "./options.mjs"

const args = process.argv.slice(2)
if (args.includes("--help")) {
  console.log(`Usage: node preview.mjs [${Object.keys(presets).join("|")}] [generator options]

Generates the project into preview/, starts it, and copies your changes to template/ and cli/ into it as you save.
The preset defaults to ai. The database is SQLite unless you pass --db=postgres. Each combination keeps its own data.`)
  process.exit(0)
}
const preset = args[0] && !args[0].startsWith("-") ? args.shift() : "ai"
const repo = path.resolve(import.meta.dirname, "..")
const name = [preset, ...args].join("-").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")
const project = path.join(repo, "preview", name)
const stateFile = `${project}.json`
const at = (file) => path.join(project, file)
const shell = process.platform === "win32"
const pnpm = (...list) => spawnSync("pnpm", list, { cwd: project, stdio: ["ignore", "inherit", "inherit"], shell }).status === 0

/** Generates into a temporary directory. A new process each time, so edits to the generator count too */
function render() {
  const temp = mkdtempSync(path.join(tmpdir(), "sarta-preview-"))
  try {
    const target = path.join(temp, "preview")
    const { status, stderr } = spawnSync(
      process.execPath,
      [path.join(import.meta.dirname, "index.mjs"), target, `--preset=${preset}`, "--db=sqlite", "--name=Preview", ...args, "--yes", "--no-install"],
      { encoding: "utf8" },
    )
    if (status !== 0) throw new Error(/^Error: (.*)$/m.exec(stderr)?.[1] ?? stderr.trim())
    const files = new Map()
    for (const entry of readdirSync(target, { recursive: true, withFileTypes: true })) {
      const file = path.relative(target, path.join(entry.parentPath, entry.name))
      if (entry.isFile() && file.split(path.sep)[0] !== ".git") files.set(file.replaceAll("\\", "/"), readFileSync(path.join(target, file)))
    }
    return files
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

let state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")) : {}
const hash = (content) => createHash("sha1").update(content).digest("hex")
const isDependency = (file) => /(^|\/)package\.json$|^pnpm-/.test(file)
const isSchema = (file) => /\.table\.ts$|^apps\/api\/src\/core\/db\/(schema|columns)\.ts$/.test(file)

/** Writes only what changed, so the running dev servers can hot reload */
async function sync() {
  const files = render()
  const changed = [...files].filter(([file, content]) => state[file] !== hash(content)).map(([file]) => file)
  const removed = Object.keys(state).filter((file) => !files.has(file))
  const all = [...changed, ...removed]
  if (!all.length) return
  const install = all.some(isDependency)
  const schema = all.some(isSchema)
  const restart = child && (install || schema || all.some((file) => file.startsWith("scripts/")))
  if (restart) await stop()
  for (const file of changed) {
    mkdirSync(path.dirname(at(file)), { recursive: true })
    writeFileSync(at(file), files.get(file))
  }
  for (const file of removed) rmSync(at(file), { force: true })
  // Saved only after every step works, so a failed step runs again next time
  const next = Object.fromEntries([...files].map(([file, content]) => [file, hash(content)]))
  if (Object.keys(state).length) console.log(`\n[preview] ${all.length > 5 ? `${all.length} files` : all.join(", ")}\n`)
  if (install && !pnpm("install", "--no-frozen-lockfile")) throw new Error("pnpm install failed")
  if (schema && existsSync(at("apps/api/migrations")) && !pnpm("db:generate", "--name", "preview"))
    throw new Error(`The migration needs a decision. Run pnpm db:generate in ${project}, or delete that directory to start over`)
  state = next
  writeFileSync(stateFile, JSON.stringify(state))
  if (restart) start()
}

let child
function start() {
  const scripts = JSON.parse(readFileSync(at("package.json"), "utf8")).scripts
  // Its own process group: pnpm doesn't pass signals on to the servers it starts
  child = spawn("pnpm", [scripts.dev ? "dev" : "dev:desktop"], { cwd: project, stdio: ["ignore", "inherit", "inherit"], shell, detached: !shell })
  child.on("exit", (code) => !stopping && process.exit(code ?? 0))
}
let stopping = false
async function stop() {
  stopping = true
  if (child && child.exitCode === null && child.signalCode === null) {
    const done = new Promise((resolve) => child.once("exit", resolve))
    if (shell) spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"])
    else {
      const kill = (signal) => {
        try {
          process.kill(-child.pid, signal)
        } catch {} // Already gone
      }
      kill("SIGTERM")
      const timer = setTimeout(kill, 10_000, "SIGKILL")
      await done
      clearTimeout(timer)
    }
  }
  child = undefined
  stopping = false
}
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.on(signal, async () => {
    await stop()
    process.exit(0)
  })

const fail = (message) => {
  console.error(`[preview] ${message}`)
  process.exit(1)
}
if (!presets[preset]) fail(`Unknown preset: ${preset}`)
const busy = (port) =>
  new Promise((resolve) => {
    const socket = connect(port, "localhost", () => (socket.destroy(), resolve(true)))
    socket.on("error", () => resolve(false))
  })
for (const port of preset === "desktop" ? [] : [3000, 3001, 5173])
  if (await busy(port)) fail(`Port ${port} is in use. Stop the other dev server first`)

// Its own repository: tools such as Tailwind would otherwise follow this repository's .gitignore and skip preview/
mkdirSync(project, { recursive: true })
if (!existsSync(at(".git"))) spawnSync("git", ["init", "--quiet"], { cwd: project })
await sync().catch((error) => fail(error.message))
if (existsSync(at(".env.example"))) {
  if (!existsSync(at(".env"))) {
    const password = randomBytes(9).toString("base64url")
    writeFileSync(
      at(".env"),
      readFileSync(at(".env.example"), "utf8")
        .replace(/^APP_SECRET=.*$/m, `APP_SECRET=${randomBytes(32).toString("hex")}`)
        .replace(/^DATABASE_URL=.*$/m, "DATABASE_URL=postgres://postgres:postgres@localhost:5432/app")
        .replace(/^ADMIN_EMAIL=.*$/m, "ADMIN_EMAIL=admin@example.com")
        .replace(/^ADMIN_PASSWORD=.*$/m, `ADMIN_PASSWORD=${password}`),
      { mode: 0o600 },
    )
  }
  const env = readFileSync(at(".env"), "utf8")
  const value = (key) => new RegExp(`^${key}=(.*)$`, "m").exec(env)?.[1]
  console.log(`
[preview] ${project}
  Console  ${value("ADMIN_URL")}   ${value("ADMIN_EMAIL")} / ${value("ADMIN_PASSWORD")}${value("WEB_URL") ? `\n  Website  ${value("WEB_URL")}` : ""}
`)
}
start()

let timer
let running = Promise.resolve()
for (const dir of ["template", "cli"])
  watch(path.join(repo, dir), { recursive: true }, (_, file) => {
    if (!file || file.split(path.sep).some((part) => ignored.has(part) || part.endsWith(".gen.ts"))) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      running = running.then(sync).catch((error) => console.error(`\n[preview] ${error.message}\n[preview] Fix it and save again\n`))
    }, 150)
  })
