import { z } from "zod"
import { adminApi, ok } from "../base.ts"

export const permissions = ["setting:read", "setting:update"] as const

export const admin = {
  /** Secrets only report whether they are set, never their content */
  get: adminApi("setting:read")
    .route({ method: "GET", path: "/admin/settings" })
    .output(
      z.object({ values: z.record(z.string(), z.unknown()), secrets: z.record(z.string(), z.boolean()) }),
    ),
  /** Send only changed keys. null clears a secret */
  update: adminApi("setting:update")
    .route({ method: "PATCH", path: "/admin/settings" })
    .input(z.object({ values: z.record(z.string(), z.unknown()) }))
    .output(ok),
  testMail: adminApi("setting:update")
    .route({ method: "POST", path: "/admin/settings/test-mail" })
    .input(z.object({ to: z.email() }))
    .output(ok),
}
