import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import { flags as toFlags } from "./options.mjs"
import { keys, paths, scripts } from "./manifest.mjs"
import pkg from "../package.json" with { type: "json" }

const template = path.resolve(import.meta.dirname, "../template")
export const ignored = new Set(["node_modules", ".next", ".source", ".turbo", ".vite", "dist", "out", "target", "gen", "data", ".git", ".DS_Store", ".env", ".env.release", "next-env.d.ts", "routeTree.gen.ts"])
const binary = /\.(png|ico|icns|woff2?|jpg|webp)$/

/** Conditions may only use flag names and ! && || () */
export function test(expression, flags) {
  const js = expression.replace(/[a-z][a-z-]*/g, (name) => {
    if (!(name in flags)) throw new Error(`Unknown flag: ${name}`)
    return String(flags[name])
  })
  if (!/^(true|false|[!&|()\s])+$/.test(js)) throw new Error(`Invalid condition: ${expression}`)
  return Function(`return ${js}`)()
}
const marker = /^\s*(?:\/\/|#|\/\*|\{\/\*|<!--)\s*#(if|endif)\b\s*(.*?)\s*(?:\*\/\}?|-->)?\s*$/
export function strip(text, flags, file = "") {
  const stack = []
  const out = []
  for (const line of text.split("\n")) {
    const [, kind, expression] = marker.exec(line) ?? []
    if (kind === "if") stack.push(test(expression, flags))
    else if (kind === "endif") {
      if (!stack.length) throw new Error(`${file}: unexpected #endif`)
      stack.pop()
    } else if (stack.every(Boolean)) out.push(stack.length ? line.replace(/^(\s*)(?:\/\/~|#~) ?/, "$1") : line)
  }
  if (stack.length) throw new Error(`${file}: missing #endif`)
  return out.join("\n")
}

function walk(dir, visit) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name)
    if (lstatSync(file).isDirectory()) walk(file, visit)
    else visit(file)
  }
}
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"))
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)

/** Which dependencies each package actually uses */
function references(root) {
  const result = new Map()
  for (const group of ["apps", "packages"]) {
    if (!existsSync(path.join(root, group))) continue
    for (const name of readdirSync(path.join(root, group))) {
      const dir = path.join(root, group, name)
      const file = path.join(dir, "package.json")
      if (!existsSync(file)) continue
      const pkg = readJson(file)
      let source = ""
      walk(dir, (f) => {
        if (!f.includes("node_modules") && !f.endsWith("package.json") && /\.(tsx?|m?js|css|json|mdx|html)$/.test(f)) source += readFileSync(f, "utf8")
      })
      const used = new Set()
      for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
        const target = dep === "@types/mdx" ? "fumadocs-mdx" : dep.startsWith("@types/") ? dep.slice(7) : dep
        const name = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        // Only import statements count, not plain text such as the string "pg"
        if (new RegExp(`(?:(?:from|import|import\\(|require\\(|resolve\\()\\s*["']|node_modules/)${name}(?:["'/])`).test(source)) used.add(dep)
      }
      result.set(pkg.name, { file, used })
    }
  }
  return result
}

export function generate(target, options) {
  const flags = toFlags(options)
  const at = (file) => path.join(target, file)
  mkdirSync(target, { recursive: true })
  cpSync(template, target, {
    recursive: true,
    filter: (source) => {
      const name = path.basename(source)
      if (source === template) return true
      if (name.startsWith(".env.") && name !== ".env.example") return false
      return !(ignored.has(name) || /\.gen\.ts$|\.tsbuildinfo$|^desktop-signing\.tmp|^\.npmrc$/.test(name) || (lstatSync(source).isSymbolicLink() && name === "content"))
    },
  })
  // npm strips .gitignore from tarballs. The prepack script ships a copy under a safe name.
  if (!existsSync(at(".gitignore"))) copyFileSync(path.join(import.meta.dirname, "gitignore"), at(".gitignore"))
  const before = references(target)

  // Standalone docs site: move the content over from the website
  if (flags["docs-site"]) renameSync(at("apps/web/content"), at("apps/docs/content"))
  for (const [condition, list] of paths) if (test(condition, flags)) for (const file of list) rmSync(at(file), { recursive: true, force: true })
  if (flags.backend) {
    const [keep, drop] = flags.postgres ? ["pg", "sqlite"] : ["sqlite", "pg"]
    for (const kind of ["columns", "driver"]) {
      const file = `apps/api/src/core/db/${kind}`
      renameSync(at(`${file}.${keep}.ts`), at(`${file}.ts`))
      rmSync(at(`${file}.${drop}.ts`))
    }
  }
  for (const app of ["tauri", "electron"]) if (flags[app]) renameSync(at(`apps/desktop-${app}`), at("apps/desktop"))

  // Replace once so a name or identifier that contains "sarta" stays intact.
  const replacements = {
    "sarta-app": options.slug,
    "com.example.sarta": options.appId,
    sarta: options.slug,
    Sarta: options.name,
    "desktop-tauri": "desktop",
    "desktop-electron": "desktop",
  }
  walk(target, (file) => {
    if (binary.test(file) || file.endsWith("pnpm-lock.yaml") || file.endsWith("Cargo.lock")) return
    const source = readFileSync(file, "utf8")
    const text = strip(source, flags, path.relative(target, file)).replace(
      /sarta-app|com\.example\.sarta|sarta|Sarta|desktop-tauri|desktop-electron/g,
      (match) => replacements[match],
    )
    if (text !== source) writeFileSync(file, text)
  })

  // JSON can't hold markers, so keys are removed according to the manifest
  for (const [condition, file, list] of keys) {
    if (!test(condition, flags)) continue
    const files = file.includes("*") ? readdirSync(at(path.dirname(path.dirname(file)))).map((l) => file.replace("*", l)) : [file]
    for (const f of files) {
      if (!existsSync(at(f))) continue
      const json = readJson(at(f))
      for (const key of list) {
        const parts = Array.isArray(key) ? key : key.split(".")
        const parent = parts.slice(0, -1).reduce((o, k) => o?.[k], json)
        if (!parent) continue
        const last = parts.at(-1)
        if (last.endsWith("*")) for (const k of Object.keys(parent)) k.startsWith(last.slice(0, -1)) && delete parent[k]
        else if (Array.isArray(parent)) parent.splice(Number(last), 1)
        else delete parent[last]
      }
      writeJson(at(f), json)
    }
  }
  const root = readJson(at("package.json"))
  for (const [condition, list] of scripts) if (test(condition, flags)) for (const name of list) delete root.scripts[name]
  root.version = "0.1.0"
  writeJson(at("package.json"), root)

  // Drop dependencies nothing imports any more, from each package and from the catalog
  const needed = new Set(Object.keys(root.devDependencies))
  const names = new Set([...references(target).keys()])
  for (const [name, { file, used }] of references(target)) {
    const pkg = readJson(file)
    const old = before.get(name === "@app/desktop" ? `@app/desktop-${options.desktop}` : name)
    for (const group of ["dependencies", "devDependencies"])
      for (const dep of Object.keys(pkg[group] ?? {})) {
        if ((old?.used.has(dep) && !used.has(dep)) || (dep.startsWith("@app/") && !names.has(dep))) delete pkg[group][dep]
        else needed.add(dep)
      }
    writeJson(file, pkg)
  }
  const workspace = at("pnpm-workspace.yaml")
  const [head, catalog] = readFileSync(workspace, "utf8").split(/^catalog:\n/m)
  const sections = catalog.trimEnd().split(/\n\n/).map((section) => section.split("\n").filter((line) => /^\s*#/.test(line) || needed.has(/^\s*"?([^":]+)"?:/.exec(line)?.[1])))
  writeFileSync(workspace, `${head}catalog:\n${sections.filter((s) => s.some((l) => !/^\s*#/.test(l))).map((s) => s.join("\n")).join("\n\n")}\n`)

  if (flags.mirror) {
    writeFileSync(at(".npmrc"), "registry=https://registry.npmmirror.com\n")
    if (existsSync(at(".env.example")))
      writeFileSync(at(".env.example"), readFileSync(at(".env.example"), "utf8").replace(/^# (NPM_REGISTRY|\w+_IMAGE)=/gm, "$1=").replace("# Uncomment when building Docker images on a server in China", "# Mirrors in China used when building Docker images"))
  }
  writeJson(at("starter.json"), { generator: pkg.version, createdAt: new Date().toISOString().slice(0, 10), options })

  const prune = (dir) => {
    for (const entry of readdirSync(dir)) if (lstatSync(path.join(dir, entry)).isDirectory()) prune(path.join(dir, entry))
    if (dir !== target && !readdirSync(dir).length) rmdirSync(dir)
  }
  prune(target)
}
