// Checks AGENTS.md files: size limit, the CLAUDE.md next to each, and whether the paths they mention exist
import { existsSync, globSync, readFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const skip = (f) =>
  f.split(path.sep).some((p) => ["node_modules", ".next", "out", "target", "dist"].includes(p))
const docs = globSync("{**/AGENTS.md,docs/agents/**/*.md,.agents/skills/*/SKILL.md}", {
  cwd: root,
  exclude: skip,
}).filter((f) => !skip(f))
const problems = []
const LIMIT = { root: 8 * 1024, other: 12 * 1024 }
for (const file of docs) {
  const text = readFileSync(path.join(root, file), "utf8")
  const limit = file === "AGENTS.md" ? LIMIT.root : LIMIT.other
  if (Buffer.byteLength(text) > limit) problems.push(`${file}: over ${limit / 1024} KB, split it up`)
  if (path.basename(file) === "AGENTS.md") {
    const stub = path.join(root, path.dirname(file), "CLAUDE.md")
    if (!existsSync(stub) || readFileSync(stub, "utf8").trim() !== "@AGENTS.md")
      problems.push(`${path.join(path.dirname(file), "CLAUDE.md")}: should contain @AGENTS.md`)
  }
  // Only inline code that looks like a path; anything with < > * is a placeholder
  for (const [, token] of text.replace(/^```[\s\S]*?^```/gm, "").matchAll(/`([^`\n]+)`/g)) {
    if (!/^[\w.@()[\]$/-]+\/[\w.@()[\]$/-]*$/.test(token) || /^(@|\/|https?:)/.test(token)) continue
    const first = token.split("/")[0]
    const local = path.join(root, path.dirname(file))
    if (!existsSync(path.join(root, first)) && !existsSync(path.join(local, first))) continue
    if (!existsSync(path.join(root, token)) && !existsSync(path.join(local, token)))
      problems.push(`${file}: path does not exist: ${token}`)
  }
}
console.log(problems.length ? problems.join("\n") : `Agent docs OK: ${docs.length} files`)
process.exit(problems.length ? 1 : 0)
