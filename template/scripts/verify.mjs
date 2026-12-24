// pnpm verify: the single definition of done. Every check runs, then a summary is printed
import { spawn, spawnSync } from "node:child_process"

const shell = process.platform === "win32"
if (spawnSync("node", ["scripts/gen.mjs"], { stdio: "inherit" }).status !== 0) process.exit(1)
const checks = {
  format: ["pnpm", "exec", "oxfmt", "--check"],
  lint: ["pnpm", "exec", "oxlint", "--quiet"],
  messages: ["node", "scripts/check-i18n.mjs"],
  "agent docs": ["node", "scripts/check-agents.mjs"],
  types: ["pnpm", "exec", "turbo", "typecheck", "--output-logs=errors-only"],
  tests: ["pnpm", "exec", "turbo", "test", "--output-logs=errors-only"],
}
const results = await Promise.all(
  Object.entries(checks).map(
    ([name, [command, ...args]]) =>
      new Promise((resolve) => {
        const child = spawn(command, args, { shell, env: { ...process.env, FORCE_COLOR: "1" } })
        let output = ""
        child.stdout.on("data", (d) => (output += d))
        child.stderr.on("data", (d) => (output += d))
        child.on("close", (code) => resolve({ name, ok: code === 0, output }))
      }),
  ),
)
for (const { name, ok, output } of results) if (!ok) console.log(`\n── ${name} ──\n${output.trim()}`)
console.log(`\n${results.map(({ name, ok }) => `${ok ? "PASS" : "FAIL"}  ${name}`).join("\n")}`)
process.exit(results.every((r) => r.ok) ? 0 : 1)
