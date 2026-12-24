#!/usr/bin/env node
import { spawnSync } from "node:child_process"
import { existsSync, readdirSync } from "node:fs"
import path from "node:path"
import { createInterface } from "node:readline/promises"
import { parseArgs } from "node:util"
import { generate } from "./generate.mjs"
import { complete, describe, presets } from "./options.mjs"
import pkg from "../package.json" with { type: "json" }

const usage = `Usage: create-sarta <directory> [options]

  -v, --version                       Print the Sarta version
  -h, --help                          Show this help
  --preset <admin|site|ai|desktop>    Admin tool / website / AI app / desktop app
  --db <sqlite|postgres>              Database
  --web / --no-web                    Website (plus sign-in and workspace when users are on)
  --users / --no-users                User accounts on the website
  --ai / --no-ai                      AI features
  --example / --no-example            Example "posts" module (a blog when there is a website)
  --redis / --no-redis                Redis cache, needed when running several API replicas
  --desktop <none|tauri|electron>     Desktop app
  --docs <none|embedded|standalone>   Docs: embedded at /docs, or a separate site
  --backend / --no-backend            Turn off for a purely local desktop app
  --name <name>                       Product name, defaults to the directory name
  --app-id <com.company.app>          Desktop app identifier
  --mirror                            Use package and image mirrors in China
  --yes                               Ask nothing; use preset values for anything not given
  --no-install                        Only write the files, don't install dependencies`

const bool = { type: "boolean" }
const text = { type: "string" }
let parsed
try {
  parsed = parseArgs({
    allowPositionals: true,
    allowNegative: true,
    options: { preset: text, db: text, web: bool, users: bool, ai: bool, example: bool, redis: bool, desktop: text, docs: text, backend: bool, name: text, "app-id": text, mirror: bool, yes: bool, install: bool, help: { ...bool, short: "h" }, version: { ...bool, short: "v" } },
  })
} catch (error) {
  console.error(`${error.message}\n\n${usage}`)
  process.exit(1)
}
const { values, positionals } = parsed
if (values.version) {
  console.log(pkg.version)
  process.exit(0)
}
if (values.help) {
  console.log(usage)
  process.exit(0)
}
const fail = (message) => {
  console.error(message)
  process.exit(1)
}

const interactive = !values.yes && process.stdin.isTTY
const rl = interactive && createInterface({ input: process.stdin, output: process.stdout })
const ask = async (question, fallback) => (await rl.question(`${question}${fallback ? ` (${fallback})` : ""}: `)).trim() || fallback
async function choose(question, items, fallback) {
  const index = Math.max(0, items.findIndex(([value]) => value === fallback))
  console.log(`\n${question}`)
  items.forEach(([, label], i) => console.log(`  ${i + 1}. ${label}`))
  for (;;) {
    const answer = await ask("Enter a number", String(index + 1))
    if (items[Number(answer) - 1]) return items[Number(answer) - 1][0]
  }
}
const confirm = async (question, fallback) => /^y/i.test(await ask(`${question} y/n`, fallback ? "y" : "n"))

const dir = positionals[0] ?? (interactive ? await ask("Project directory", "my-app") : fail(usage))
const target = path.resolve(dir)
if (existsSync(target) && readdirSync(target).length) fail(`Directory is not empty: ${target}`)
const slug = path.basename(target).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "app"

if (values.preset && !presets[values.preset]) fail(`Unknown preset: ${values.preset}\n\n${usage}`)
const given = Object.fromEntries(["db", "web", "users", "ai", "example", "redis", "desktop", "docs", "backend", "mirror"].filter((k) => values[k] !== undefined).map((k) => [k, values[k]]))
let options
let name = values.name
let appId = values["app-id"]
if (!interactive) options = { ...presets[values.preset ?? "admin"].options, ...given }
else {
  name ??= await ask("Product name", slug)
  const preset = values.preset ?? (await choose("Preset", [...Object.entries(presets).map(([k, p]) => [k, `${p.label}: ${p.hint}`]), ["custom", "Custom: choose each option"]], "admin"))
  options = { ...(presets[preset] ?? presets.admin).options, ...given }
  console.log(`\n${describe(options)}`)
  if (preset === "custom" || (await confirm("\nChange anything?", false))) {
    const yes = async (key, question) => given[key] ?? (options[key] = await confirm(question, options[key]))
    if (given.desktop === undefined) options.desktop = await choose("Desktop app", [["none", "None"], ["tauri", "Tauri: small download, good for wrappers and small tools"], ["electron", "Electron: for Node libraries, child processes or complex local data"]], options.desktop)
    if (options.desktop !== "none") await yes("backend", "Include a backend and admin console? Without them the app is purely local")
    if (options.backend) {
      if (given.db === undefined) options.db = await choose("Database", [["sqlite", "SQLite: one server, least setup"], ["postgres", "PostgreSQL: several replicas or a lot of data"]], options.db)
      await yes("web", "Website")
      await yes("users", "User accounts (sign-up, sign-in and workspace)")
      await yes("ai", "AI features")
      await yes("example", "Example \"posts\" module")
      await yes("redis", "Redis")
      if (given.docs === undefined) options.docs = await choose("Docs", [["none", "None"], ...(options.web ? [["embedded", "On the website at /docs"]] : []), ["standalone", "Separate site"]], options.docs)
    }
  }
  if (options.desktop !== "none") appId ??= await ask("Desktop app identifier (can't change after release)", `com.example.${slug}`)
}
rl && rl.close()

try {
  options = complete(options)
  name ??= slug
  if (/["\\<>{}`$\n]/.test(name)) throw new Error("The product name can't contain quotes, backslashes, angle brackets, braces, backticks or $")
  appId ??= `com.example.${slug}`
  if (!/^[a-zA-Z][\w-]*(\.[a-zA-Z][\w-]*)+$/.test(appId)) throw new Error("The app identifier must look like com.company.app")
} catch (error) {
  fail(error.message)
}
generate(target, { ...options, name, slug, appId })
console.log(`\nCreated ${target}\n${describe(options)}\n`)

const run = (command, args) => spawnSync(command, args, { cwd: target, stdio: "inherit", shell: process.platform === "win32" }).status === 0
run("git", ["init", "--quiet", "--initial-branch=main"])
const steps = [["install", "--no-frozen-lockfile"], ["gen"], ...(options.backend ? [["db:generate", "--name", "init"]] : []), ["format"]]
let done = values.install !== false
if (done)
  for (const step of steps)
    if (!run("pnpm", step)) {
      console.error(`\nThis step failed: pnpm ${step.join(" ")}. Fix the problem, then continue from this step inside the project.`)
      done = false
      process.exitCode = 1
      break
    }
if (done)
  console.log(`
Next:
  cd ${path.relative(process.cwd(), target) || "."}
  ${options.backend ? "pnpm dev            start everything, then open the setup link printed in the terminal" : "pnpm dev:desktop    start the desktop app"}

To build with an AI agent: fill in docs/product/brief.md, then ask it to run the kickoff skill.`)
else if (values.install === false) console.log(`Run these in the project directory:\n${steps.map((s) => `  pnpm ${s.join(" ")}`).join("\n")}`)
