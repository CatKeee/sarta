import { rateLimit } from "../../core/rate-limit.ts"
import { os } from "../../core/rpc.ts"
import { exchangeCode } from "./desktop.service.ts"

export const handlers = {
  exchange: os.public.desktop.exchange.handler(async ({ input, context }) => {
    await rateLimit(`desktop:${context.ip}`, 20, 300)
    return { token: await exchangeCode(input.code, input.verifier) }
  }),
}
