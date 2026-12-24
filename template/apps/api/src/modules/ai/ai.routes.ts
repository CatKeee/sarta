import { convertToModelMessages, describeError, streamText, type UIMessage } from "@app/ai"
import { Hono } from "hono"
import { bodyLimit } from "hono/body-limit"
import { z } from "zod"
import { ai } from "../../ai.ts"
import type { AppEnv } from "../../app.ts"
import { appError } from "../../core/errors.ts"
import { logger } from "../../core/logger.ts"
// #if users
import { rateLimit } from "../../core/rate-limit.ts"
import { appUsers } from "../../core/rpc.ts"
// #endif
import { requireStaff } from "../../core/rpc.ts"

const Body = z.object({
  messages: z
    .array(z.custom<UIMessage>((m) => typeof m === "object" && m !== null && "parts" in m))
    .min(1)
    .max(200),
  model: z.string().max(200).optional(),
  reasoning: z.enum(["off", "low", "medium", "high", "max"]).optional(),
  extra: z.record(z.string(), z.unknown()).optional(),
})

async function chat(raw: unknown, signal: AbortSignal, options: { model?: string; showErrors: boolean }) {
  const body = Body.safeParse(raw)
  if (!body.success) throw appError("BAD_REQUEST")
  // Clients may only send conversation messages, never system messages
  const messages = body.data.messages.filter((m) => m.role !== "system")
  const result = streamText({
    model: options.model
      ? ai.model(options.model)
      : ai.model(body.data.model ?? "smart", { reasoning: body.data.reasoning, extra: body.data.extra }),
    messages: await convertToModelMessages(messages),
    abortSignal: signal,
  })
  return result.toUIMessageStreamResponse({
    onError: (error) => {
      logger.error({ err: error }, "Chat failed")
      return options.showErrors ? describeError(error) : "AI_UPSTREAM_ERROR"
    },
  })
}

/** Streaming chat. Works directly with useChat from @ai-sdk/react */
export const routes = new Hono<AppEnv>()
  .use("/api/ai/*", bodyLimit({ maxSize: 20 * 1024 * 1024 }))
  .use("/api/admin/ai/*", bodyLimit({ maxSize: 20 * 1024 * 1024 }))
  /** Console playground: any model and parameters */
  .post("/api/admin/ai/chat", async (c) => {
    await requireStaff(c.get("headers"), "ai:run")
    return chat(await c.req.json(), c.req.raw.signal, { showErrors: true })
  })
  // #if users
  /** Website example: always uses the smart alias, rate-limited per user */
  .post("/api/ai/chat", async (c) => {
    const user = await appUsers.resolve?.(c.get("headers"))
    if (!user) throw appError("UNAUTHORIZED")
    await rateLimit(`chat:${user.id}`, 30, 60)
    return chat(await c.req.json(), c.req.raw.signal, { model: "smart", showErrors: false })
  })
// #endif
