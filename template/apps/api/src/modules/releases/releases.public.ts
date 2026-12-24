import { os } from "../../core/rpc.ts"
import * as service from "./releases.service.ts"

export const handlers = {
  latest: os.public.releases.latest.handler(async ({ input }) => {
    const hit = await service.latestRelease(input.channel)
    if (!hit) return null
    const { version, notes, publishedAt, artifacts } = hit.release
    return {
      version,
      notes,
      publishedAt: publishedAt!,
      artifacts: artifacts.filter((a) => a.kind === "installer"),
    }
  }),
  check: os.public.releases.check.handler(({ input }) => service.checkVersion(input.version, input.channel)),
}
