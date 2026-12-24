import { z } from "zod"
import { adminApi, listOutput, listQuery } from "../base.ts"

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
    .input(listQuery.extend({ from: z.date().optional(), to: z.date().optional() }))
    .output(listOutput(AuditLog)),
}
