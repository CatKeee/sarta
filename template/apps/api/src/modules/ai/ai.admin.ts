import { AiConfigError, describeError } from "@app/ai"
import { ORPCError } from "@orpc/server"
import { appError } from "../../core/errors.ts"
import { os } from "../../core/rpc.ts"
import * as service from "./ai.service.ts"

/** The playground needs the provider's reason, so it goes into data.detail */
const explain = async <T>(work: () => Promise<T>): Promise<T> => {
  try {
    return await work()
  } catch (error) {
    if (error instanceof ORPCError) throw error
    throw appError(error instanceof AiConfigError ? "AI_NOT_CONFIGURED" : "AI_UPSTREAM_ERROR", 422, {
      detail: describeError(error),
    })
  }
}

export const handlers = {
  getConfig: os.admin.ai.getConfig.handler(() => service.getConfig()),
  updateConfig: os.admin.ai.updateConfig.handler(async ({ input, context }) => {
    await service.updateConfig(input)
    context.audit({ target: input.providers.map((p) => p.id).join(", ") })
    return { ok: true as const }
  }),
  searchModels: os.admin.ai.searchModels.handler(({ input }) => service.searchModels(input)),
  run: os.admin.ai.run.handler(({ input }) => explain(() => service.run(input))),
  task: os.admin.ai.task.handler(({ input }) => explain(() => service.task(input.taskId))),
}
