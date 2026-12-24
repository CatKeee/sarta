import { z } from "zod"
import { adminApi, defineSettings, ok } from "../base.ts"

export const permissions = ["ai:read", "ai:update", "ai:run"] as const

export const ModelKind = z.enum(["chat", "embedding", "rerank", "image", "speech", "transcription", "video"])

export const ProviderConfig = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  /** Preset provider ID; use custom for your own */
  preset: z.string(),
  /** Overrides the default address, or sets it for a custom provider */
  baseURL: z.union([z.url(), z.literal("")]).default(""),
  /** Protocol of a custom provider */
  protocol: z.string().default(""),
  apiKeys: z.array(z.string().min(1)).max(20).default([]),
  enabled: z.boolean().default(true),
})
/** Alias: business code only uses these. model looks like "openai/gpt-x", with the provider ID before the slash */
export const AliasConfig = z.object({
  alias: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
  model: z.string().min(3),
  fallbacks: z.array(z.string().min(3)).max(5).default([]),
})
export const AiConfig = z.object({
  providers: z.array(ProviderConfig).max(50),
  aliases: z.array(AliasConfig).max(50),
})
export type AiConfig = z.output<typeof AiConfig>

export const settings = defineSettings({
  "ai.config": {
    group: "ai",
    schema: AiConfig,
    default: { providers: [], aliases: [] },
    secret: true,
    input: "custom",
  },
})

export const admin = {
  /** apiKeys come back masked; sending the mask back means unchanged */
  getConfig: adminApi("ai:read")
    .route({ method: "GET", path: "/admin/ai/config" })
    .output(
      z.object({
        config: AiConfig,
        presets: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            baseURL: z.string(),
            env: z.string(),
            envConfigured: z.boolean(),
          }),
        ),
        protocols: z.array(z.string()),
        warnings: z.array(z.object({ model: z.string(), sunset: z.string() })),
      }),
    ),
  updateConfig: adminApi("ai:update")
    .route({ method: "PUT", path: "/admin/ai/config" })
    .input(AiConfig)
    .output(ok),
  /** The catalog only suggests; models that aren't listed can be entered too */
  searchModels: adminApi("ai:read")
    .route({ method: "GET", path: "/admin/ai/models" })
    .input(
      z.object({ q: z.string().default(""), provider: z.string().optional(), kind: ModelKind.optional() }),
    )
    .output(
      z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          kind: ModelKind,
          context: z.number().nullable(),
          sunset: z.string().nullable(),
        }),
      ),
    ),
  /** Playground: every capability except chat (which streams through POST /api/admin/ai/chat) */
  run: adminApi("ai:run")
    .route({ method: "POST", path: "/admin/ai/run" })
    .input(
      z.object({
        kind: ModelKind.exclude(["chat"]),
        model: z.string().min(1),
        input: z.string().min(1).max(20_000),
        extra: z.record(z.string(), z.unknown()).default({}),
      }),
    )
    .output(
      z.object({
        text: z.string().optional(),
        urls: z.array(z.string()).optional(),
        taskId: z.string().optional(),
        ms: z.number(),
      }),
    ),
  task: adminApi("ai:run")
    .route({ method: "GET", path: "/admin/ai/tasks/{taskId}" })
    .input(z.object({ taskId: z.string() }))
    .output(
      z.object({
        status: z.enum(["running", "succeeded", "failed"]),
        urls: z.array(z.string()),
        error: z.string().nullable(),
      }),
    ),
}
