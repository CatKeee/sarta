import { z } from "zod"
import { adminApi, idInput, listOutput, listQuery, ok } from "../base.ts"

export const permissions = ["staff:read", "staff:create", "staff:update", "staff:delete"] as const

export const Staff = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  disabled: z.boolean(),
  isSuper: z.boolean(),
  twoFactorEnabled: z.boolean(),
  roles: z.array(z.object({ id: z.string(), name: z.string() })),
  createdAt: z.date(),
})

export const StaffInput = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.email().toLowerCase(),
  roleIds: z.array(z.string()).max(50),
})
export const password = z.string().min(8).max(128)

export const admin = {
  list: adminApi("staff:read")
    .route({ method: "GET", path: "/admin/staff" })
    .input(
      listQuery.extend({
        disabled: z.boolean().optional(),
        twoFactorEnabled: z.boolean().optional(),
        roleId: z.string().optional(),
        isSuper: z.boolean().optional(),
      }),
    )
    .output(listOutput(Staff)),
  create: adminApi("staff:create")
    .route({ method: "POST", path: "/admin/staff" })
    .input(StaffInput.extend({ password }))
    .output(idInput),
  update: adminApi("staff:update")
    .route({ method: "PATCH", path: "/admin/staff/{id}" })
    .input(StaffInput.partial().extend({ id: z.string(), disabled: z.boolean().optional() }))
    .output(ok),
  /** Resetting a password ends all of the person's sessions and can turn off two-factor authentication (for a lost authenticator) */
  resetPassword: adminApi("staff:update")
    .route({ method: "POST", path: "/admin/staff/{id}/reset-password" })
    .input(idInput.extend({ password, resetTwoFactor: z.boolean().default(false) }))
    .output(ok),
  remove: adminApi("staff:delete")
    .route({ method: "DELETE", path: "/admin/staff/{id}" })
    .input(idInput)
    .output(ok),
}
