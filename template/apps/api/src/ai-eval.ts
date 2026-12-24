import { globSync, readFileSync } from "node:fs"
import path from "node:path"
import { describeError, generateText } from "@app/ai"
import { ai } from "./ai.ts"
import { closeDb } from "./core/db/index.ts"
import { loadPrompt } from "./prompt.ts"

// Runs the prompt cases against real models: pnpm ai:eval [name]
const root = path.resolve(import.meta.dirname, "../prompts")
const only = process.argv[2]
let failed = 0
for (const name of globSync("*/cases.json", { cwd: root })
  .map(path.dirname)
  .filter((n) => !only || n === only)) {
  const cases = JSON.parse(readFileSync(path.join(root, name, "cases.json"), "utf8")) as {
    variables: Record<string, string>
    input: string
    mustInclude?: string[]
    mustNotInclude?: string[]
  }[]
  for (const [i, item] of cases.entries()) {
    const { model, instructions } = loadPrompt(name, item.variables)
    try {
      const { text } = await generateText({ model: ai.model(model), instructions, prompt: item.input })
      const lower = text.toLowerCase()
      const problems = [
        ...(item.mustInclude ?? [])
          .filter((s) => !lower.includes(s.toLowerCase()))
          .map((s) => `missing "${s}"`),
        ...(item.mustNotInclude ?? [])
          .filter((s) => lower.includes(s.toLowerCase()))
          .map((s) => `should not contain "${s}"`),
      ]
      if (problems.length) failed++
      console.log(`\n${problems.length ? "✗" : "✓"} ${name} #${i + 1} ${problems.join(", ")}\n${text}`)
    } catch (error) {
      failed++
      console.log(`\n✗ ${name} #${i + 1} ${describeError(error)}`)
    }
  }
}
await closeDb()
process.exit(failed ? 1 : 0)
