import { streamText } from "@app/ai"
import { Hono } from "hono"
import { z } from "zod"
import { ai } from "../../ai.ts"
import type { AppEnv } from "../../app.ts"
import { appError } from "../../core/errors.ts"
import { requireStaff } from "../../core/rpc.ts"
import { loadPrompt } from "../../prompt.ts"

const Body = z.object({ content: z.string().min(1).max(100_000), language: z.string().max(40) })

/** Example: using AI inside a business module. Returns a plain text stream */
export const routes = new Hono<AppEnv>().post("/api/admin/posts/summarize", async (c) => {
  await requireStaff(c.get("headers"), "post:update")
  const body = Body.safeParse(await c.req.json())
  if (!body.success) throw appError("BAD_REQUEST")
  const { model, instructions } = loadPrompt("post-summary", { language: body.data.language })
  const result = streamText({
    model: ai.model(model),
    instructions,
    prompt: body.data.content,
    abortSignal: c.req.raw.signal,
  })
  return result.toTextStreamResponse()
})
