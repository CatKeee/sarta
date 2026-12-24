import type { ModelKind } from "./types.ts"

/**
 * A protocol is the AI SDK package we speak through. A provider compatible with an existing one only needs an entry below.
 * openai is Chat Completions, openai-responses is Responses; cohere-rerank is the common Cohere-shaped rerank API.
 */
export const protocols = [
  "openai-compatible",
  "openai",
  "openai-responses",
  "anthropic",
  "google",
  "xai",
  "alibaba",
  "bytedance",
  "klingai",
  "minimax",
  "fal",
  "replicate",
  "black-forest-labs",
  "elevenlabs",
  "deepgram",
  "cohere",
  "voyage",
  "cohere-rerank",
] as const
export type Protocol = (typeof protocols)[number]

/**
 * How reasoning is expressed. effort: reasoning_effort; thinking: {thinking:{type}} plus optional reasoning_effort;
 * enable: enable_thinking; openrouter: {reasoning:{effort}}. Official packages (openai, anthropic, google...) handle it themselves, so leave it out.
 */
export type ReasoningDialect = "effort" | "thinking" | "enable" | "openrouter"

export interface ProviderPreset {
  id: string
  name: string
  env: string
  baseURL?: string
  /** Default protocol; individual capabilities can use another */
  protocol: Protocol
  protocols?: Partial<Record<ModelKind, Protocol>>
  reasoning?: ReasoningDialect
  /** ID on models.dev, used to sync the catalog; defaults to id */
  catalog?: string | false
}

export const providers: ProviderPreset[] = [
  { id: "openai", name: "OpenAI", env: "OPENAI_API_KEY", protocol: "openai-responses" },
  { id: "anthropic", name: "Anthropic", env: "ANTHROPIC_API_KEY", protocol: "anthropic" },
  { id: "google", name: "Google Gemini", env: "GEMINI_API_KEY", protocol: "google" },
  { id: "xai", name: "xAI", env: "XAI_API_KEY", protocol: "xai" },
  {
    id: "mistral",
    name: "Mistral",
    env: "MISTRAL_API_KEY",
    baseURL: "https://api.mistral.ai/v1",
    protocol: "openai-compatible",
    protocols: { speech: "openai", transcription: "openai" },
  },

  {
    id: "deepseek",
    name: "DeepSeek",
    env: "DEEPSEEK_API_KEY",
    baseURL: "https://api.deepseek.com",
    protocol: "openai-compatible",
    reasoning: "thinking",
  },
  {
    id: "alibaba",
    name: "Alibaba Cloud Model Studio",
    env: "DASHSCOPE_API_KEY",
    baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    protocol: "openai-compatible",
    protocols: { video: "alibaba", rerank: "cohere-rerank" },
    reasoning: "enable",
    catalog: "alibaba-cn",
  },
  {
    id: "volcengine",
    name: "Volcengine Ark",
    env: "ARK_API_KEY",
    baseURL: "https://ark.cn-beijing.volces.com/api/v3",
    protocol: "openai-compatible",
    protocols: { image: "bytedance", video: "bytedance" },
    reasoning: "thinking",
  },
  {
    id: "byteplus",
    name: "BytePlus",
    env: "BYTEPLUS_API_KEY",
    baseURL: "https://ark.ap-southeast.bytepluses.com/api/v3",
    protocol: "openai-compatible",
    protocols: { image: "bytedance", video: "bytedance" },
    reasoning: "thinking",
  },
  {
    id: "zhipu",
    name: "Zhipu AI",
    env: "ZHIPU_API_KEY",
    baseURL: "https://open.bigmodel.cn/api/paas/v4",
    protocol: "openai-compatible",
    reasoning: "thinking",
    catalog: "zhipuai",
  },
  {
    id: "zai",
    name: "Z.ai",
    env: "ZAI_API_KEY",
    baseURL: "https://api.z.ai/api/paas/v4",
    protocol: "openai-compatible",
    reasoning: "thinking",
  },
  {
    id: "moonshot",
    name: "Moonshot (China)",
    env: "MOONSHOT_API_KEY",
    baseURL: "https://api.moonshot.cn/v1",
    protocol: "openai-compatible",
    reasoning: "effort",
    catalog: "moonshotai-cn",
  },
  {
    id: "moonshot-global",
    name: "Moonshot (Global)",
    env: "MOONSHOT_GLOBAL_API_KEY",
    baseURL: "https://api.moonshot.ai/v1",
    protocol: "openai-compatible",
    reasoning: "effort",
    catalog: "moonshotai",
  },
  { id: "minimax", name: "MiniMax", env: "MINIMAX_API_KEY", protocol: "minimax" },
  {
    id: "tencent",
    name: "Tencent TokenHub",
    env: "TENCENT_TOKENHUB_API_KEY",
    baseURL: "https://tokenhub.tencentmaas.com/v1",
    protocol: "openai-compatible",
    reasoning: "thinking",
    catalog: "tencent-tokenhub",
  },
  {
    id: "stepfun",
    name: "StepFun",
    env: "STEPFUN_API_KEY",
    baseURL: "https://api.stepfun.com/v1",
    protocol: "openai-compatible",
    reasoning: "effort",
  },
  {
    id: "xiaomi",
    name: "Xiaomi MiMo",
    env: "XIAOMI_API_KEY",
    baseURL: "https://api.xiaomimimo.com/v1",
    protocol: "openai-compatible",
    reasoning: "thinking",
  },
  {
    id: "qianfan",
    name: "Baidu Qianfan",
    env: "QIANFAN_API_KEY",
    baseURL: "https://qianfan.baidubce.com/v2",
    protocol: "openai-compatible",
    catalog: false,
  },

  {
    id: "openrouter",
    name: "OpenRouter",
    env: "OPENROUTER_API_KEY",
    baseURL: "https://openrouter.ai/api/v1",
    protocol: "openai-compatible",
    reasoning: "openrouter",
  },
  {
    id: "siliconflow",
    name: "SiliconFlow",
    env: "SILICONFLOW_API_KEY",
    baseURL: "https://api.siliconflow.cn/v1",
    protocol: "openai-compatible",
    protocols: { rerank: "cohere-rerank", speech: "openai", transcription: "openai" },
    reasoning: "enable",
    catalog: "siliconflow-cn",
  },
  {
    id: "groq",
    name: "Groq",
    env: "GROQ_API_KEY",
    baseURL: "https://api.groq.com/openai/v1",
    protocol: "openai-compatible",
    protocols: { transcription: "openai", speech: "openai" },
    reasoning: "effort",
  },
  {
    id: "together",
    name: "Together AI",
    env: "TOGETHER_API_KEY",
    baseURL: "https://api.together.ai/v1",
    protocol: "openai-compatible",
    protocols: { rerank: "cohere-rerank" },
    catalog: "togetherai",
  },
  {
    id: "fireworks",
    name: "Fireworks",
    env: "FIREWORKS_API_KEY",
    baseURL: "https://api.fireworks.ai/inference/v1",
    protocol: "openai-compatible",
    reasoning: "effort",
    catalog: "fireworks-ai",
  },
  {
    id: "cerebras",
    name: "Cerebras",
    env: "CEREBRAS_API_KEY",
    baseURL: "https://api.cerebras.ai/v1",
    protocol: "openai-compatible",
    reasoning: "effort",
  },
  {
    id: "ollama",
    name: "Ollama (local)",
    env: "OLLAMA_API_KEY",
    baseURL: "http://localhost:11434/v1",
    protocol: "openai-compatible",
    catalog: false,
  },

  { id: "klingai", name: "Kling", env: "KLING_API_KEY", protocol: "klingai", catalog: false },
  { id: "bfl", name: "Black Forest Labs", env: "BFL_API_KEY", protocol: "black-forest-labs", catalog: false },
  { id: "fal", name: "fal", env: "FAL_API_KEY", protocol: "fal", catalog: false },
  { id: "replicate", name: "Replicate", env: "REPLICATE_API_TOKEN", protocol: "replicate", catalog: false },
  { id: "elevenlabs", name: "ElevenLabs", env: "ELEVENLABS_API_KEY", protocol: "elevenlabs", catalog: false },
  { id: "deepgram", name: "Deepgram", env: "DEEPGRAM_API_KEY", protocol: "deepgram", catalog: false },
  { id: "cohere", name: "Cohere", env: "COHERE_API_KEY", protocol: "cohere" },
  { id: "voyage", name: "Voyage", env: "VOYAGE_API_KEY", protocol: "voyage", catalog: false },
  {
    id: "jina",
    name: "Jina",
    env: "JINA_API_KEY",
    baseURL: "https://api.jina.ai/v1",
    protocol: "openai-compatible",
    protocols: { rerank: "cohere-rerank" },
    catalog: false,
  },
]

export const presetOf = (id: string) => providers.find((p) => p.id === id)
