import { z } from "zod"
import { adminApi, appApi, defineSettings, idInput, listOutput, listQuery, ok, period } from "../base.ts"

export const permissions = ["user:read", "user:update"] as const

export const settings = defineSettings({
  "users.allowSignup": { group: "users", schema: z.boolean(), default: true, public: true, input: "switch" },
})

export const User = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  disabled: z.boolean(),
  createdAt: z.date(),
})

export const admin = {
  list: adminApi("user:read")
    .route({ method: "GET", path: "/admin/users" })
    .input(
      listQuery.extend({
        ...period,
        disabled: z.boolean().optional(),
        emailVerified: z.boolean().optional(),
      }),
    )
    .output(listOutput(User)),
  /** Disabling ends all of the user's sessions at once */
  setDisabled: adminApi("user:update")
    .route({ method: "POST", path: "/admin/users/{id}/disabled" })
    .input(idInput.extend({ disabled: z.boolean() }))
    .output(ok),
}

export const app = {
  me: appApi.route({ method: "GET", path: "/app/me" }).output(User),
}
