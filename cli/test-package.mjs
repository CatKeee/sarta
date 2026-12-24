// Install the exact archive a user would get, without talking to the registry.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import pkg from "../package.json" with { type: "json" }

const root = path.resolve(import.meta.dirname, "..")
const temp = mkdtempSync(path.join(tmpdir(), "sarta-pack-"))
const run = (command, args, cwd = temp) =>
  execFileSync(command, args, { cwd, encoding: "utf8", shell: process.platform === "win32" }).trim()
const read = (file) => readFileSync(path.join(temp, file), "utf8")

try {
  run("npm", ["pack", "--silent", "--pack-destination", temp], root)
  const archive = path.join(temp, `${pkg.name}-${pkg.version}.tgz`)
  run("npm", ["install", "--offline", "--no-audit", "--no-fund", "--ignore-scripts", archive])
  const bin = path.join(temp, "node_modules", ".bin", pkg.name)
  assert.equal(run(bin, ["--version"]), pkg.version)
  run(bin, ["demo", "--preset=ai", "--docs=standalone", "--desktop=tauri", "--app-id=org.sarta.demo", "--yes", "--no-install"])
  assert.equal(JSON.parse(read("demo/starter.json")).generator, pkg.version)
  assert.equal(JSON.parse(read("demo/apps/desktop/src-tauri/tauri.conf.json")).identifier, "org.sarta.demo")
  assert.equal(read("demo/.gitignore"), readFileSync(path.join(root, "template/.gitignore"), "utf8"))
  assert.equal(run("git", ["check-ignore", ".env"], path.join(temp, "demo")), ".env")
  for (const file of [".env.example", "pnpm-lock.yaml", ".claude/skills/kickoff/SKILL.md", "apps/docs/content"]) {
    assert.ok(existsSync(path.join(temp, "demo", file)), `Missing ${file}`)
  }
  run(bin, ["local", "--preset=desktop", "--yes", "--no-install"])
  assert.ok(!existsSync(path.join(temp, "local/apps/api")))
  assert.ok(!existsSync(path.join(temp, "local/.env.example")))
  console.log(`PASS  ${pkg.name}@${pkg.version} archive`)
} finally {
  rmSync(temp, { recursive: true, force: true })
}
