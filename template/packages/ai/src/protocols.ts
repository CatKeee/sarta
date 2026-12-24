import type {
  EmbeddingModelV4,
  Experimental_VideoModelV4 as VideoModelV4,
  ImageModelV4,
  LanguageModelV4,
  RerankingModelV4,
  SpeechModelV4,
  TranscriptionModelV4,
} from "@ai-sdk/provider"
import { cohereRerank } from "./rerank.ts"
import type { Protocol } from "./providers.ts"
import type { ModelKind } from "./types.ts"

export interface ModelByKind {
  chat: LanguageModelV4
  embedding: EmbeddingModelV4
  rerank: RerankingModelV4
  image: ImageModelV4
  speech: SpeechModelV4
  transcription: TranscriptionModelV4
  video: VideoModelV4
}

interface Settings {
  name: string
  apiKey: string
  baseURL?: string
  fetch: typeof fetch
}

/** Protocol packages load on demand; a project usually uses two or three */
async function load(protocol: Protocol, { name, ...s }: Settings): Promise<any> {
  switch (protocol) {
    case "openai-compatible":
      if (!s.baseURL) throw new Error(`Provider ${name} has no base URL`)
      return (await import("@ai-sdk/openai-compatible")).createOpenAICompatible({
        ...s,
        name,
        baseURL: s.baseURL,
        includeUsage: true,
        supportsStructuredOutputs: true,
      })
    case "openai":
    case "openai-responses":
      return (await import("@ai-sdk/openai")).createOpenAI({ ...s, name })
    case "anthropic":
      return (await import("@ai-sdk/anthropic")).createAnthropic(s)
    case "google":
      return (await import("@ai-sdk/google")).createGoogle(s)
    case "xai":
      return (await import("@ai-sdk/xai")).createXai(s)
    case "alibaba":
      // Video uses the native API, whose address differs from the compatible mode
      return (await import("@ai-sdk/alibaba")).createAlibaba({
        ...s,
        videoBaseURL: s.baseURL && new URL(s.baseURL).origin,
      })
    case "bytedance":
      return (await import("@ai-sdk/bytedance")).createByteDance(s)
    case "klingai": {
      // The new API takes a single key; the old one takes "AccessKey:SecretKey"
      const [accessKey, secretKey] = s.apiKey.split(":")
      const { createKlingAI } = await import("@ai-sdk/klingai")
      return createKlingAI(secretKey ? { baseURL: s.baseURL, fetch: s.fetch, accessKey, secretKey } : s)
    }
    case "minimax":
      return (await import("@ai-sdk/minimax")).createMiniMax(s)
    case "fal":
      return (await import("@ai-sdk/fal")).createFal(s)
    case "replicate":
      return (await import("@ai-sdk/replicate")).createReplicate({
        apiToken: s.apiKey,
        baseURL: s.baseURL,
        fetch: s.fetch,
      })
    case "black-forest-labs":
      return (await import("@ai-sdk/black-forest-labs")).createBlackForestLabs(s)
    case "elevenlabs":
      return (await import("@ai-sdk/elevenlabs")).createElevenLabs(s)
    case "deepgram":
      return (await import("@ai-sdk/deepgram")).createDeepgram(s)
    case "cohere":
      return (await import("@ai-sdk/cohere")).createCohere(s)
    case "voyage":
      return (await import("@ai-sdk/voyage")).createVoyage(s)
    case "cohere-rerank":
      return { rerankingModel: (id: string) => cohereRerank({ ...s, name, modelId: id }) }
  }
}

const methods: Record<ModelKind, string> = {
  chat: "languageModel",
  embedding: "embeddingModel",
  rerank: "rerankingModel",
  image: "imageModel",
  speech: "speechModel",
  transcription: "transcriptionModel",
  video: "videoModel",
}

export async function createModel<K extends ModelKind>(
  protocol: Protocol,
  kind: K,
  modelId: string,
  settings: Settings,
): Promise<ModelByKind[K]> {
  const provider = await load(protocol, settings)
  const method = kind === "chat" && protocol === "openai" ? "chat" : methods[kind]
  // Video is still experimental in some packages, so the method name has a prefix
  const create =
    provider[method] ?? provider[`experimental_${method}`] ?? provider[method.replace("Model", "")]
  if (!create) throw new Error(`${settings.name} does not support ${kind} (protocol ${protocol})`)
  return create.call(provider, modelId)
}
