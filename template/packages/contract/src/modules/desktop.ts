import { z } from "zod"
import { appApi, publicApi } from "../base.ts"

/** Desktop sign-in: signing in through the browser yields a one-time code (PKCE), which the app exchanges for a session token */
export const app = {
  authorize: appApi
    .route({ method: "POST", path: "/app/desktop/authorize" })
    .input(z.object({ challenge: z.string().min(43).max(128) }))
    .output(z.object({ code: z.string() })),
}
export const publicRoutes = {
  exchange: publicApi
    .route({ method: "POST", path: "/public/desktop/exchange" })
    .errors({ DESKTOP_CODE_INVALID: { status: 400 } })
    .input(z.object({ code: z.string(), verifier: z.string().min(43).max(128) }))
    .output(z.object({ token: z.string() })),
}
