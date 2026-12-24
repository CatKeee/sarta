// Generates representative combinations, then installs, checks and builds each. Usage: node test.mjs [name...] [--keep] [--no-build]
import { spawn } from "node:child_process"
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import { availableParallelism, tmpdir } from "node:os"
import path from "node:path"

const all = {
  admin: ["--preset=admin", "--no-example"],
  site: ["--preset=site", "--ai"],
  "site-bare": ["--preset=site", "--no-example", "--users"],
  ai: ["--preset=ai", "--desktop=tauri", "--redis"],
  "ai-electron": ["--preset=ai", "--db=sqlite", "--docs=standalone", "--desktop=electron", "--no-example"],
  "api-tauri": ["--preset=admin", "--desktop=tauri"],
  "local-tauri": ["--preset=desktop"],
  "local-electron": ["--preset=desktop", "--desktop=electron"],
}
const args = process.argv.slice(2)
const names = args.filter((a) => !a.startsWith("--"))
const root = mkdtempSync(path.join(tmpdir(), "sarta-test-"))
const cli = path.join(import.meta.dirname, "index.mjs")

const run = (cwd, command, list) =>
  new Promise((resolve) => {
    const child = spawn(command, list, { cwd, env: { ...process.env, CI: "1", NEXT_TELEMETRY_DISABLED: "1" } })
    let output = ""
    child.stdout.on("data", (d) => (output += d))
    child.stderr.on("data", (d) => (output += d))
    child.on("close", (code) => resolve({ ok: code === 0, output }))
  })
/** Things that must not survive generation */
function leftovers(dir) {
  const found = []
  const visit = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const file = path.join(d, entry.name)
      if (["node_modules", ".git", ".next", "dist", "target", "gen"].includes(entry.name) || entry.name.startsWith("pnpm-lock")) continue
      if (entry.isDirectory()) visit(file)
      else if (/\.(ts|tsx|mjs|cjs|json|md|mdx|yaml|css|toml|rs|conf|service|html)$|Caddyfile|Dockerfile|\.env/.test(entry.name)) {
        const text = readFileSync(file, "utf8")
        for (const word of ["#if ", "#endif", "//~", "Sarta", "com.example.sarta"]) if (text.includes(word)) found.push(`${path.relative(dir, file)} contains ${word}`)
        // Chinese is only allowed in translations, sample data and the language name
        if (/\p{Script=Han}/u.test(text) && !/zh-CN|cases\.json$|packages\/i18n\/src\/index\.ts$|new-module\.mjs$/.test(file)) found.push(`${path.relative(dir, file)} contains Chinese text`)
      }
    }
  }
  visit(dir)
  return found
}

let failed = 0
const queue = Object.entries(all).filter(([name]) => !names.length || names.includes(name))
async function worker() {
  for (let next; (next = queue.shift()); ) {
    const [name, options] = next
    const dir = path.join(root, name)
    const start = Date.now()
    const steps = [
      [import.meta.dirname, "node", [cli, dir, "--yes", "--name=Demo App", "--app-id=com.acme.demo", ...options]],
      [dir, "pnpm", ["verify"]],
    ]
    if (!args.includes("--no-build") && !name.startsWith("local")) steps.push([dir, "pnpm", ["build"]])
    let problem = ""
    for (const [cwd, command, list] of steps) {
      const { ok, output } = await run(cwd, command, list)
      if (!ok) {
        problem = `${command} ${list.slice(0, 2).join(" ")}\n${output.slice(-3500)}`
        break
      }
    }
    if (!problem) problem = leftovers(dir).join("\n")
    if (problem) failed++
    console.log(`${problem ? "FAIL" : "PASS"}  ${name}  ${Math.round((Date.now() - start) / 1000)}s${problem ? `\n${problem}\n` : ""}`)
  }
}
// Parallelism follows the core count, with some headroom
const workers = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 3)))
await Promise.all(Array.from({ length: workers }, worker))
if (args.includes("--keep") || failed) console.log(`Projects kept in ${root}`)
else rmSync(root, { recursive: true, force: true })
process.exitCode = failed ? 1 : 0
