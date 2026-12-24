import { z } from "zod"
import { adminApi, idInput, ok } from "../base.ts"

export const permissions = ["role:read", "role:create", "role:update", "role:delete"] as const

export const Role = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  permissions: z.array(z.string()),
  staffCount: z.int(),
})
export const RoleInput = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().max(200).default(""),
  permissions: z.array(z.string()).max(500),
})

export const admin = {
  list: adminApi("role:read").route({ method: "GET", path: "/admin/roles" }).output(z.array(Role)),
  create: adminApi("role:create")
    .route({ method: "POST", path: "/admin/roles" })
    .input(RoleInput)
    .output(idInput),
  update: adminApi("role:update")
    .route({ method: "PUT", path: "/admin/roles/{id}" })
    .input(RoleInput.extend({ id: z.string() }))
    .output(ok),
  remove: adminApi("role:delete")
    .route({ method: "DELETE", path: "/admin/roles/{id}" })
    .input(idInput)
    .output(ok),
}
