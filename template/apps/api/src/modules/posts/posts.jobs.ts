import { defineJob } from "../../core/jobs.ts"
import * as repo from "./posts.repo.ts"

/** Scheduled publishing. It may run more than once, so it only acts when both status and time match */
export const publishPost = defineJob<{ id: string; at: string }>({
  name: "posts.publish",
  async handler({ id, at }) {
    await repo.publishScheduled(id, new Date(at))
  },
})
