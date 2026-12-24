// Syncs the model catalog from models.dev. Manual corrections go in src/catalog.overrides.json, which takes priority.
import { readFileSync, writeFileSync } from "node:fs"
import { providers } from "../src/providers.ts"
import type { CatalogModel } from "../src/catalog.ts"
import type { ModelKind } from "../src/types.ts"

const source = process.argv[2]
const raw = source
  ? readFileSync(source, "utf8")
  : await fetch("https://models.dev/api.json").then((r) =>
      r.ok ? r.text() : Promise.reject(new Error(`models.dev ${r.status}`)),
    )
const all = JSON.parse(raw) as Record<string, { models: Record<string, any> } | undefined>

const kindOf = (id: string, m: any): ModelKind => {
  const out: string[] = m.modalities?.output ?? ["text"]
  if (/embed/i.test(id)) return "embedding"
  if (/rerank/i.test(id)) return "rerank"
  if (/transcri|whisper|-asr|scribe/i.test(id)) return "transcription"
  if (out.includes("video")) return "video"
  if (out.includes("image") && (!out.includes("text") || /image|banana/i.test(id))) return "image"
  if (/tts|speech/i.test(id) || (out.includes("audio") && !out.includes("text"))) return "speech"
  return "chat"
}

const models: Record<string, CatalogModel> = {}
for (const p of providers) {
  if (p.catalog === false) continue
  const entry = all[p.catalog ?? p.id]
  if (!entry) {
    console.warn(`models.dev has no ${p.catalog ?? p.id}, skipped`)
    continue
  }
  for (const [id, m] of Object.entries(entry.models)) {
    const effort = m.reasoning_options?.find((o: any) => o.type === "effort")
    const canToggle = m.reasoning_options?.some((o: any) => o.type === "toggle")
    models[`${p.id}/${id}`] = {
      name: m.name ?? id,
      kind: kindOf(id, m),
      ...(m.limit?.context ? { context: m.limit.context } : {}),
      ...(m.limit?.output ? { output: m.limit.output } : {}),
      ...(m.cost?.input !== undefined
        ? { price: [m.cost.input, m.cost.output ?? 0, m.cost.cache_read ?? m.cost.input] }
        : {}),
      ...(effort?.values ? { efforts: effort.values } : {}),
      ...(m.reasoning && m.reasoning_options && !canToggle && !effort?.values?.includes("none")
        ? { alwaysThinks: true }
        : {}),
      ...(m.status === "deprecated" ? { sunset: "deprecated" } : {}),
    }
  }
}

const target = new URL("../src/catalog.json", import.meta.url)
let before: string[] = []
try {
  before = Object.keys(JSON.parse(readFileSync(target, "utf8")).models)
} catch {}
const ids = Object.keys(models)
const body = ids
  .sort()
  .map((id) => `    ${JSON.stringify(id)}: ${JSON.stringify(models[id])}`)
  .join(",\n")
writeFileSync(
  target,
  `{\n  "date": "${new Date().toISOString().slice(0, 10)}",\n  "models": {\n${body}\n  }\n}\n`,
)
const added = ids.filter((id) => !before.includes(id))
const removed = before.filter((id) => !ids.includes(id))
console.log(`${ids.length} models, ${added.length} added, ${removed.length} removed`)
if (before.length)
  [...added.map((i) => `+ ${i}`), ...removed.map((i) => `- ${i}`)]
    .slice(0, 100)
    .forEach((l) => console.log(l))
