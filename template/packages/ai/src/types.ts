export type ModelKind = "chat" | "embedding" | "rerank" | "image" | "speech" | "transcription" | "video"

/** Reasoning effort. off means as little as possible; unsupported levels use the nearest one */
export type Reasoning = "off" | "low" | "medium" | "high" | "max"

export interface ResolvedProvider {
  id: string
  /** Preset ID or custom */
  preset: string
  baseURL?: string
  protocol?: string
  apiKeys: string[]
}

export interface Alias {
  alias: string
  model: string
  fallbacks?: string[]
}

export interface AiSettings {
  providers: ResolvedProvider[]
  aliases: Alias[]
}

export interface UsageEvent {
  kind: ModelKind
  provider: string
  model: string
  inputTokens?: number
  outputTokens?: number
  cachedTokens?: number
  /** Estimated cost in USD from catalog prices; empty when the catalog has none */
  cost?: number
  ms: number
  /** Number of images, vectors and so on */
  units?: number
}

export interface GeneratedFile {
  /** One of the two: the file content, or the provider's temporary link */
  data?: Uint8Array
  url?: string
  mediaType: string
}

export interface CallOptions {
  /** Provider parameters merged into the request body as is, so new ones work the day they ship */
  extra?: Record<string, unknown>
  signal?: AbortSignal
}
