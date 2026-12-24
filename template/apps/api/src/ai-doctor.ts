import { catalog, describeError, generateText } from "@app/ai"
import { ai, aiSettings } from "./ai.ts"
import { closeDb, migrate } from "./core/db/index.ts"

// pnpm ai:doctor: checks that aliases work and warns about models being retired. Only chat models get a real request; try images, video and so on in the console playground
await migrate()
const { providers, aliases } = await aiSettings()
if (!providers.length)
  console.log(
    "No provider is configured. Add one on the AI page in the console, or set an environment variable such as OPENAI_API_KEY",
  )
let failed = 0
for (const { alias, model } of aliases) {
  const kind = catalog[model]?.kind
  if (kind && kind !== "chat") {
    console.log(`-  ${alias} → ${model} (${kind}, not tested)`)
    continue
  }
  const start = Date.now()
  try {
    // Use the model ID rather than the alias, so fallbacks can't hide a problem
    await generateText({
      model: ai.model(model),
      prompt: "Reply with OK",
      maxOutputTokens: 200,
      maxRetries: 0,
    })
    console.log(`✓  ${alias} → ${model}  ${Date.now() - start} ms`)
  } catch (error) {
    failed++
    console.log(`✗  ${alias} → ${model}  ${describeError(error)}`)
  }
}
for (const { model, sunset } of await ai.sunsets()) console.log(`!  ${model} will be retired on ${sunset}`)
await closeDb()
process.exit(failed ? 1 : 0)
