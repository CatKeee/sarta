import { readFileSync } from "node:fs"
import path from "node:path"

/**
 * Prompts used by the product live in prompts/<name>/prompt.md, not in code.
 * The header names the model alias; the body uses {{variables}}. After a change, compare results with pnpm ai:eval <name>.
 */
const root = path.resolve(import.meta.dirname, "../prompts")
export function loadPrompt(name: string, variables: Record<string, string>) {
  const source = readFileSync(path.join(root, name, "prompt.md"), "utf8")
  const [, head = "", body = ""] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source) ?? []
  const model = /^model:\s*(\S+)/m.exec(head)?.[1]
  if (!model) throw new Error(`Prompt ${name} does not declare a model`)
  const instructions = body.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!(key in variables)) throw new Error(`Prompt ${name} is missing variable ${key}`)
    return variables[key]!
  })
  return { model, instructions: instructions.trim() }
}
