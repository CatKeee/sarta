import { ai, persistFiles } from "../../ai.ts"
import { defineJob, enqueue } from "../../core/jobs.ts"
import type { StoredFile } from "../../core/storage.ts"

/**
 * Videos take minutes, so a background job waits for them. Usage:
 *   videoHandlers["product"] = async ({ ref, files, error }) => { update your own table }
 *   const { handle } = await ai.video.start({ model: "video", prompt })
 *   await watchVideo("product", productId, handle)
 */
export const videoHandlers: Record<
  string,
  (result: { ref: string; files: StoredFile[]; error?: string }) => Promise<void>
> = {}

const POLL_SECONDS = 10
const MAX_POLLS = 360 // one hour

const poll = defineJob<{ kind: string; ref: string; handle: string; polls: number }>({
  name: "ai.video",
  async handler(payload) {
    const notify = videoHandlers[payload.kind]
    if (!notify) throw new Error(`No video handler registered for ${payload.kind}`)
    const task = await ai.video.status(payload.handle)
    if (task.status === "succeeded")
      return notify({ ref: payload.ref, files: await persistFiles(task.files) })
    if (task.status === "failed")
      return notify({ ref: payload.ref, files: [], error: task.error ?? "failed" })
    if (payload.polls >= MAX_POLLS) return notify({ ref: payload.ref, files: [], error: "timeout" })
    await enqueue(
      poll,
      { ...payload, polls: payload.polls + 1 },
      { runAt: new Date(Date.now() + POLL_SECONDS * 1000) },
    )
  },
})
export const watchVideo = (kind: string, ref: string, handle: string) =>
  enqueue(poll, { kind, ref, handle, polls: 0 })
