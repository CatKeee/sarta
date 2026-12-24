import { presetOf, protocols, providers, searchCatalog, type ModelKind } from "@app/ai"
import type { AiConfig } from "@app/contract/modules/ai"
import { ai, persistFiles } from "../../ai.ts"
import { cache } from "../../core/cache.ts"
import { sha256 } from "../../core/crypto.ts"
import { appError } from "../../core/errors.ts"
import { getSetting, updateSettings } from "../../core/settings.ts"
import { fileUrl } from "../../core/storage.ts"

const mask = (key: string) => (key.length > 12 ? `${key.slice(0, 3)}••••${key.slice(-4)}` : "••••••••")

export async function getConfig() {
  const config = await getSetting("ai.config")
  return {
    config: { ...config, providers: config.providers.map((p) => ({ ...p, apiKeys: p.apiKeys.map(mask) })) },
    presets: providers.map((p) => ({
      id: p.id,
      name: p.name,
      baseURL: p.baseURL ?? "",
      env: p.env,
      envConfigured: !!process.env[p.env],
    })),
    protocols: [...protocols],
    warnings: await ai.sunsets(),
  }
}

export async function updateConfig(input: AiConfig) {
  const current = await getSetting("ai.config")
  const ids = input.providers.map((p) => p.id)
  if (
    new Set(ids).size !== ids.length ||
    new Set(input.aliases.map((a) => a.alias)).size !== input.aliases.length
  )
    throw appError("AI_DUPLICATE_ID", 422)
  const next = input.providers.map((provider) => {
    if (provider.preset === "custom" && !provider.baseURL) throw appError("AI_BASE_URL_REQUIRED", 422)
    if (provider.preset !== "custom" && !presetOf(provider.preset)) throw appError("BAD_REQUEST")
    const old = current.providers.find((p) => p.id === provider.id)
    const apiKeys = provider.apiKeys.map((key) => {
      if (!key.includes("•")) return key.trim()
      // A new address requires entering the key again; otherwise anyone who can edit it could send the saved key to their own server
      if (!old || old.baseURL !== provider.baseURL || old.preset !== provider.preset)
        throw appError("AI_KEY_REQUIRED", 422, { provider: provider.id })
      const kept = old.apiKeys.find((k) => mask(k) === key)
      if (!kept) throw appError("AI_KEY_REQUIRED", 422, { provider: provider.id })
      return kept
    })
    return { ...provider, apiKeys }
  })
  await updateSettings({ "ai.config": { ...input, providers: next } })
}

export const searchModels = (input: { q?: string; provider?: string; kind?: ModelKind }) =>
  searchCatalog(input).map((m) => ({
    id: m.id,
    name: m.name,
    kind: m.kind,
    context: m.context ?? null,
    sunset: m.sunset ?? null,
  }))

/** Playground: the input is always one piece of text, interpreted by capability */
export async function run(input: {
  kind: Exclude<ModelKind, "chat">
  model: string
  input: string
  extra?: Record<string, unknown>
}) {
  const start = Date.now()
  const { model, extra } = input
  const urls = async (files: Parameters<typeof persistFiles>[0]) => (await persistFiles(files)).map(fileUrl)
  const work = async (): Promise<{ text?: string; urls?: string[]; taskId?: string }> => {
    switch (input.kind) {
      case "embedding": {
        const [vector] = (await ai.embed({ model, values: [input.input], extra })).embeddings
        return {
          text: `${vector!.length} dims\n[${vector!
            .slice(0, 8)
            .map((n) => n.toFixed(5))
            .join(", ")}, …]`,
        }
      }
      case "rerank": {
        const [query = "", ...documents] = input.input.split("\n").filter(Boolean)
        if (documents.length === 0) throw appError("BAD_REQUEST")
        const { ranking } = await ai.rerank({ model, query, documents, extra })
        return { text: ranking.map((r) => `${r.score.toFixed(4)}  ${documents[r.index]}`).join("\n") }
      }
      case "image":
        return { urls: await urls((await ai.image({ model, prompt: input.input, extra })).files) }
      case "speech":
        return { urls: await urls([await ai.speech({ model, text: input.input, extra })]) }
      case "transcription":
        return { text: (await ai.transcribe({ model, audio: new URL(input.input), extra })).text }
      case "video":
        return { taskId: (await ai.video.start({ model, prompt: input.input, extra })).handle }
    }
  }
  return { ...(await work()), ms: Date.now() - start }
}

/** Checks a video job. Results are saved once; asking again returns the same files */
export async function task(handle: string) {
  const key = `ai-task:${sha256(handle)}`
  const saved = await cache.get<string[]>(key)
  if (saved) return { status: "succeeded" as const, urls: saved, error: null }
  const result = await ai.video.status(handle)
  if (result.status !== "succeeded") return { status: result.status, urls: [], error: result.error ?? null }
  const urls = (await persistFiles(result.files)).map(fileUrl)
  await cache.set(key, urls, 86_400)
  return { status: "succeeded" as const, urls, error: null }
}
