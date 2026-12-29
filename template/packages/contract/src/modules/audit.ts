import { z } from "zod"
import { adminApi, listOutput, listQuery, period } from "../base.ts"

export const permissions = ["audit:read"] as const

export const AuditLog = z.object({
  id: z.string(),
  staffName: z.string(),
  /** Procedure path, e.g. posts.create */
  action: z.string(),
  target: z.string().nullable(),
  detail: z.record(z.string(), z.unknown()),
  ip: z.string().nullable(),
  requestId: z.string(),
  createdAt: z.date(),
})

export const admin = {
  list: adminApi("audit:read")
    .route({ method: "GET", path: "/admin/audit-logs" })
    .input(
      listQuery.extend({
        ...period,
        staffId: z.string().optional(),
        /** First part of the action, e.g. posts */
        module: z
          .string()
          .regex(/^[a-zA-Z]+$/)
          .optional(),
      }),
    )
    .output(listOutput(AuditLog)),
  /** Everyone with an entry in the log, including people who have since been deleted */
  people: adminApi("audit:read")
    .route({ method: "GET", path: "/admin/audit-logs/people" })
    .output(z.array(z.object({ id: z.string(), name: z.string() }))),
}
