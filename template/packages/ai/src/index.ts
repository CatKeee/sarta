import { createHash } from "node:crypto"
import type {
  LanguageModelV4,
  LanguageModelV4CallOptions,
  LanguageModelV4StreamPart,
  LanguageModelV4Usage,
} from "@ai-sdk/provider"
import {
  embedMany,
  experimental_getVideoStatus,
  experimental_startVideo,
  generateImage,
  generateSpeech,
  rerank as sdkRerank,
  transcribe as sdkTranscribe,
} from "ai"
import { catalog } from "./catalog.ts"
import { AiConfigError, classify } from "./errors.ts"
import { reasoningBody, withExtraBody } from "./params.ts"
import { createModel, type ModelByKind } from "./protocols.ts"
import { presetOf, protocols, type Protocol } from "./providers.ts"
import type {
  AiSettings,
  CallOptions,
  GeneratedFile,
  ModelKind,
  Reasoning,
  ResolvedProvider,
  UsageEvent,
} from "./types.ts"

export * from "./types.ts"
export { AiConfigError, describeError } from "./errors.ts"
export { providers, protocols, presetOf } from "./providers.ts"
export { catalog, catalogDate, searchCatalog } from "./catalog.ts"
// Business code imports the AI SDK only through this package, so the project has one tested set of versions
export {
  convertToModelMessages,
  createUIMessageStreamResponse,
  generateObject,
  generateText,
  Output,
  streamText,
  tool,
  toUIMessageStream,
  isStepCount,
} from "ai"
export type { ModelMessage, UIMessage } from "ai"

export interface AiOptions {
  /** Read on every call, so console changes apply immediately */
  settings: () => AiSettings | Promise<AiSettings>
  onUsage?: (event: UsageEvent) => void
  onWarning?: (message: string) => void
  fetch?: typeof fetch
}

export interface ModelOptions extends CallOptions {
  reasoning?: Reasoning
}

const COOLDOWN = { rate: 60_000, auth: 10 * 60_000 }
const keyId = (key: string) => createHash("sha256").update(key).digest("hex").slice(0, 10)

interface Target {
  ref: string
  modelId: string
  provider: ResolvedProvider
  apiKey: string
}

export function createAI(options: AiOptions) {
  const warn = options.onWarning ?? ((m) => console.warn(`[ai] ${m}`))
  const cooling = new Map<string, number>()
  const baseFetch = options.fetch ?? fetch

  /** Alias → list of candidate models. Anything with a slash is treated as provider/model */
  function candidates(settings: AiSettings, nameOrRef: string): string[] {
    if (nameOrRef.includes("/")) return [nameOrRef]
    const alias = settings.aliases.find((a) => a.alias === nameOrRef)
    if (!alias)
      throw new AiConfigError(
        `Model alias "${nameOrRef}" is not configured. Add it on the AI page in the console`,
      )
    return [alias.model, ...(alias.fallbacks ?? [])]
  }

  function split(settings: AiSettings, ref: string) {
    const slash = ref.indexOf("/")
    const provider = settings.providers.find((p) => p.id === ref.slice(0, slash))
    if (!provider) throw new AiConfigError(`Provider "${ref.slice(0, slash)}" is not configured`)
    return { provider, modelId: ref.slice(slash + 1) }
  }

  function keysOf(provider: ResolvedProvider): string[] {
    // Local services such as Ollama need no key
    if (provider.apiKeys.length === 0)
      return /localhost|127\.0\.0\.1/.test(provider.baseURL ?? presetOf(provider.preset)?.baseURL ?? "")
        ? ["none"]
        : []
    const now = Date.now()
    const ready = provider.apiKeys.filter((k) => (cooling.get(keyId(k)) ?? 0) < now)
    // When all are resting, still try one; that beats failing outright
    return ready.length > 0 ? ready : provider.apiKeys.slice(0, 1)
  }

  function open<K extends ModelKind>(
    kind: K,
    target: Target,
    extra?: Record<string, unknown>,
  ): Promise<ModelByKind[K]> {
    const preset = presetOf(target.provider.preset)
    const protocol = (
      preset ? (preset.protocols?.[kind] ?? preset.protocol) : target.provider.protocol || "openai-compatible"
    ) as Protocol
    if (!protocols.includes(protocol)) throw new AiConfigError(`Unknown protocol ${protocol}`)
    return createModel(protocol, kind, target.modelId, {
      name: target.provider.id,
      apiKey: target.apiKey,
      baseURL: target.provider.baseURL || preset?.baseURL,
      fetch: withExtraBody(baseFetch, extra),
    })
  }

  /** Tries in order: every key of the same model → fallback models */
  async function attempt<T>(nameOrRef: string, call: (target: Target) => PromiseLike<T>): Promise<T> {
    const settings = await options.settings()
    let last: unknown = new AiConfigError("No model is available")
    for (const ref of candidates(settings, nameOrRef)) {
      let parts
      try {
        parts = split(settings, ref)
      } catch (error) {
        last = error
        continue
      }
      const keys = keysOf(parts.provider)
      if (keys.length === 0) last = new AiConfigError(`Provider "${parts.provider.id}" has no API key`)
      for (const apiKey of keys) {
        try {
          return await call({ ref, ...parts, apiKey })
        } catch (error) {
          last = error
          const failure = classify(error)
          if (failure === "fatal") throw error
          warn(`${ref} failed (${failure})`)
          if (failure === "transient") break
          cooling.set(keyId(apiKey), Date.now() + COOLDOWN[failure])
        }
      }
    }
    throw last
  }

  function report(kind: ModelKind, target: Target, start: number, detail: Partial<UsageEvent> = {}) {
    const price = catalog[target.ref]?.price
    const { inputTokens = 0, outputTokens = 0, cachedTokens = 0 } = detail
    const cost =
      price && inputTokens + outputTokens > 0
        ? ((inputTokens - cachedTokens) * price[0]! + cachedTokens * price[2]! + outputTokens * price[1]!) /
          1e6
        : undefined
    options.onUsage?.({
      kind,
      provider: target.provider.id,
      model: target.modelId,
      ms: Date.now() - start,
      cost,
      ...detail,
    })
  }
  const tokens = (u: LanguageModelV4Usage) => ({
    inputTokens: u.inputTokens.total,
    outputTokens: u.outputTokens.total,
    cachedTokens: u.inputTokens.cacheRead,
  })

  /**
   * Returns an AI SDK language model for streamText and generateText.
   * Takes an alias ("smart") or a full reference ("openai/some-model"); IDs missing from the catalog work too.
   */
  function model(nameOrRef: string, opts: ModelOptions = {}): LanguageModelV4 {
    const prepare = async (target: Target, call: LanguageModelV4CallOptions) => {
      const dialect = presetOf(target.provider.preset)?.reasoning
      const custom = !presetOf(target.provider.preset)
      let extra = opts.extra
      let reasoning: LanguageModelV4CallOptions["reasoning"] = call.reasoning
      if (opts.reasoning) {
        if (dialect || custom)
          extra = { ...reasoningBody(dialect ?? "effort", opts.reasoning, target.ref), ...opts.extra }
        else
          reasoning =
            opts.reasoning === "off"
              ? catalog[target.ref]?.alwaysThinks
                ? undefined
                : "none"
              : opts.reasoning
      }
      return { model: await open("chat", target, extra), call: { ...call, reasoning } }
    }
    return {
      specificationVersion: "v4",
      provider: "app",
      modelId: nameOrRef,
      supportedUrls: {}, // the SDK downloads images and sends the content, in case a fallback model doesn't accept links
      doGenerate: (call) =>
        attempt(nameOrRef, async (target) => {
          const start = Date.now()
          const ready = await prepare(target, call)
          const result = await ready.model.doGenerate(ready.call)
          report("chat", target, start, tokens(result.usage))
          return result
        }),
      doStream: (call) =>
        attempt(nameOrRef, async (target) => {
          const start = Date.now()
          const ready = await prepare(target, call)
          const result = await ready.model.doStream(ready.call)
          const watch = new TransformStream<LanguageModelV4StreamPart, LanguageModelV4StreamPart>({
            transform(part, controller) {
              if (part.type === "finish") report("chat", target, start, tokens(part.usage))
              controller.enqueue(part)
            },
          })
          return { ...result, stream: result.stream.pipeThrough(watch) }
        }),
    }
  }

  const one = <K extends ModelKind, T>(
    kind: K,
    name: string,
    extra: CallOptions["extra"],
    call: (m: ModelByKind[K], done: (d?: Partial<UsageEvent>) => void) => PromiseLike<T>,
  ) =>
    attempt(name, async (target) => {
      const start = Date.now()
      return call(await open(kind, target, extra), (d) => report(kind, target, start, d))
    })

  return {
    model,

    async embed({
      model: name,
      values,
      dimensions,
      extra,
      signal,
    }: { model: string; values: string[]; dimensions?: number } & CallOptions) {
      return one("embedding", name, extra, async (m, done) => {
        const r = await embedMany({ model: m, values, dimensions, abortSignal: signal, maxRetries: 0 })
        done({ inputTokens: r.usage.tokens, units: values.length })
        return { embeddings: r.embeddings }
      })
    },

    async rerank({
      model: name,
      query,
      documents,
      topN,
      extra,
      signal,
    }: { model: string; query: string; documents: string[]; topN?: number } & CallOptions) {
      return one("rerank", name, extra, async (m, done) => {
        const r = await sdkRerank({ model: m, query, documents, topN, abortSignal: signal, maxRetries: 0 })
        done({ units: documents.length })
        return { ranking: r.ranking.map((x) => ({ index: x.originalIndex, score: x.score })) }
      })
    },

    async image({
      model: name,
      prompt,
      size,
      aspectRatio,
      n = 1,
      extra,
      signal,
    }: {
      model: string
      prompt: string
      size?: `${number}x${number}`
      aspectRatio?: `${number}:${number}`
      n?: number
    } & CallOptions): Promise<{ files: GeneratedFile[] }> {
      return one("image", name, extra, async (m, done) => {
        const r = await generateImage({
          model: m,
          prompt,
          size,
          aspectRatio,
          n,
          abortSignal: signal,
          maxRetries: 0,
        })
        done({ units: r.images.length })
        return { files: r.images.map((i) => ({ data: i.uint8Array, mediaType: i.mediaType })) }
      })
    },

    async speech({
      model: name,
      text,
      voice,
      extra,
      signal,
    }: { model: string; text: string; voice?: string } & CallOptions): Promise<GeneratedFile> {
      return one("speech", name, extra, async (m, done) => {
        const r = await generateSpeech({ model: m, text, voice, abortSignal: signal, maxRetries: 0 })
        done({ units: text.length })
        return { data: r.audio.uint8Array, mediaType: r.audio.mediaType }
      })
    },

    async transcribe({
      model: name,
      audio,
      extra,
      signal,
    }: { model: string; audio: Uint8Array | URL } & CallOptions) {
      return one("transcription", name, extra, async (m, done) => {
        const r = await sdkTranscribe({ model: m, audio, abortSignal: signal, maxRetries: 0 })
        done({ units: r.durationInSeconds })
        return { text: r.text, seconds: r.durationInSeconds }
      })
    },

    video: {
      /** Returns a job handle at once. It carries the provider, model and job details; the caller decides where to keep it */
      async start({
        model: name,
        prompt,
        image,
        aspectRatio,
        duration,
        resolution,
        extra,
        signal,
      }: {
        model: string
        prompt: string
        image?: Uint8Array | string
        aspectRatio?: `${number}:${number}`
        duration?: number
        resolution?: `${number}x${number}`
      } & CallOptions): Promise<{ handle: string }> {
        return attempt(name, async (target) => {
          const start = Date.now()
          const m = await open("video", target, extra)
          const r = await experimental_startVideo({
            model: m,
            prompt: image ? { image, text: prompt } : prompt,
            aspectRatio,
            duration,
            resolution,
            abortSignal: signal,
            maxRetries: 0,
          })
          report("video", target, start, { units: duration })
          const handle = { ref: target.ref, key: keyId(target.apiKey), op: r.operation }
          return { handle: Buffer.from(JSON.stringify(handle)).toString("base64url") }
        })
      },
      async status(
        handle: string,
      ): Promise<{ status: "running" | "succeeded" | "failed"; files: GeneratedFile[]; error?: string }> {
        const { ref, key, op } = JSON.parse(Buffer.from(handle, "base64url").toString()) as {
          ref: string
          key: string
          op: never
        }
        const parts = split(await options.settings(), ref)
        // Must be checked with the key that submitted the job; if it was deleted, use the first one
        const apiKey = parts.provider.apiKeys.find((k) => keyId(k) === key) ?? parts.provider.apiKeys[0]
        if (!apiKey) throw new AiConfigError(`Provider "${parts.provider.id}" has no API key`)
        const r = await experimental_getVideoStatus(await open("video", { ref, ...parts, apiKey }), {
          operation: op,
        })
        if (r.status === "pending") return { status: "running", files: [] }
        if (r.status === "error") return { status: "failed", files: [], error: r.error }
        return {
          status: "succeeded",
          files: r.videos.flatMap((v): GeneratedFile[] => {
            if (v.type === "url") return [{ url: v.url, mediaType: v.mediaType }]
            if (v.type === "base64") return [{ data: Buffer.from(v.data, "base64"), mediaType: v.mediaType }]
            if (v.type === "binary") return [{ data: v.data, mediaType: v.mediaType }]
            return []
          }),
        }
      },
    },

    /** Escape hatch: calls the provider's native API, handling only the address and key */
    async raw(
      providerId: string,
      path: string,
      init: RequestInit & { auth?: (key: string) => Record<string, string> } = {},
    ): Promise<Response> {
      const { provider } = split(await options.settings(), `${providerId}/`)
      const base = provider.baseURL || presetOf(provider.preset)?.baseURL
      const url = path.startsWith("https://")
        ? path
        : base
          ? `${base.replace(/\/$/, "")}/${path.replace(/^\//, "")}`
          : undefined
      if (!url) throw new AiConfigError(`Provider "${providerId}" has no base URL. Pass a full URL`)
      const [apiKey = ""] = keysOf(provider)
      const { auth = (key) => ({ authorization: `Bearer ${key}` }), ...rest } = init
      return baseFetch(url, {
        ...rest,
        headers: { ...(rest.headers as Record<string, string>), ...auth(apiKey) },
      })
    },

    /** Models retired or about to be */
    async sunsets() {
      const { aliases } = await options.settings()
      return aliases
        .flatMap((a) => [a.model, ...(a.fallbacks ?? [])])
        .flatMap((ref) => {
          const sunset = catalog[ref]?.sunset
          return sunset ? [{ model: ref, sunset }] : []
        })
    },
  }
}
export type AI = ReturnType<typeof createAI>
