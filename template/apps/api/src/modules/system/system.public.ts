import { rateLimit } from "../../core/rate-limit.ts"
import { os } from "../../core/rpc.ts"
import { publicSettings, updateSettings } from "../../core/settings.ts"
import { checkSetupToken, createFirstAdmin, setupRequired } from "../../setup.ts"

export const handlers = {
  settings: os.public.system.settings.handler(() => publicSettings()),
  setupStatus: os.public.system.setupStatus.handler(async () => ({ required: await setupRequired() })),
  setup: os.public.system.setup.handler(async ({ input, context }) => {
    await rateLimit(`setup:${context.ip}`, 10, 600)
    checkSetupToken(input.token)
    await createFirstAdmin(input)
    await updateSettings({
      "site.name": input.siteName,
      "appearance.palette": input.palette,
      "appearance.mode": input.mode,
    })
    return { ok: true as const }
  }),
}
