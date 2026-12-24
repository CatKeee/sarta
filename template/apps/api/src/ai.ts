import { createAI, providers, type AiSettings, type GeneratedFile } from "@app/ai"
import { logger } from "./core/logger.ts"
import { safeFetch } from "./core/net-guard.ts"
import { getSetting } from "./core/settings.ts"
import { saveFile, type StoredFile } from "./core/storage.ts"

/** Console settings win. Preset providers not configured there still work when their environment variable (such as OPENAI_API_KEY) is set */
export async function aiSettings(): Promise<AiSettings> {
  const config = await getSetting("ai.config")
  const configured = new Set(config.providers.map((p) => p.id))
  return {
    aliases: config.aliases,
    providers: [
      ...config.providers
        .filter((p) => p.enabled)
        .map((p) => {
          const envKey = process.env[providers.find((x) => x.id === p.preset)?.env ?? ""]
          return { ...p, apiKeys: p.apiKeys.length || !envKey ? p.apiKeys : [envKey] }
        }),
      ...providers
        .filter((p) => !configured.has(p.id) && process.env[p.env])
        .map((p) => ({ id: p.id, preset: p.id, apiKeys: [process.env[p.env]!] })),
    ],
  }
}

/**
 * The only AI entry point in the project. Business code uses aliases: ai.model("smart").
 * onUsage only logs by default; save usage here if you need billing or statistics.
 */
export const ai = createAI({
  settings: aiSettings,
  onWarning: (message) => logger.warn(message),
  onUsage: (event) => logger.info({ ai: event }, "ai usage"),
})

/** Provider links expire after 1 to 24 hours, so copy results into our own storage */
export async function persistFiles(
  files: GeneratedFile[],
  options: { public?: boolean } = {},
): Promise<StoredFile[]> {
  return Promise.all(
    files.map(async (file) => {
      let data = file.data
      let mime = file.mediaType
      if (!data && file.url) {
        const response = await safeFetch(file.url)
        if (!response.ok) throw new Error(`Could not download the generated result: ${response.status}`)
        data = new Uint8Array(await response.arrayBuffer())
        mime = response.headers.get("content-type")?.split(";")[0] ?? mime
      }
      if (!data) throw new Error("The generated result is empty")
      const ext = mime.split("/")[1]?.replace("jpeg", "jpg").replace("mpeg", "mp3") ?? "bin"
      return saveFile(data, {
        name: `ai-${Date.now()}.${ext}`,
        mime,
        size: data.byteLength,
        public: options.public,
      })
    }),
  )
}
