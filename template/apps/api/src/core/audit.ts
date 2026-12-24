import type { StaffActor } from "./auth/staff.ts"
import { db } from "./db/index.ts"
import { auditLogs } from "./db/schema.ts"
import { logger } from "./logger.ts"
import type { Context } from "./rpc.ts"

const SENSITIVE = /password|secret|token|api_?key|signature|verifier/i

/** Input summary for the log: sensitive fields are masked, long values truncated */
export function summarize(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return value.length > 200 ? `${value.slice(0, 200)}…` : value
  if (value === null || typeof value !== "object" || value instanceof Date) return value ?? null
  if (depth >= 4) return "…"
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => summarize(v, depth + 1))
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SENSITIVE.test(k) ? "***" : summarize(v, depth + 1)]),
  )
}

/** What a handler can add to its log entry: context.audit({ target: row.name }) */
export interface AuditInfo {
  target?: string
  detail?: Record<string, unknown>
}

/** Console writes are recorded automatically. If recording fails we only log it; the finished operation is unaffected */
export async function recordAudit(
  entry: AuditInfo & {
    context: Pick<Context, "ip" | "requestId">
    staff: StaffActor
    action: string
    input: unknown
  },
) {
  const { context, staff, action, input, target, detail } = entry
  const id = (input as { id?: unknown } | undefined)?.id
  await db
    .insert(auditLogs)
    .values({
      staffId: staff.id,
      staffName: staff.name,
      action,
      ip: context.ip,
      requestId: context.requestId,
      target: target ?? (typeof id === "string" ? id : null),
      detail: { ...(summarize(input ?? {}) as Record<string, unknown>), ...detail },
    })
    .catch((err: unknown) => logger.error({ err, action }, "Could not write the audit log"))
}
