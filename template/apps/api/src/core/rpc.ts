import { AUTHENTICATED, allPermissions, contract, type RouteMeta } from "@app/contract"
import { isContractProcedure } from "@orpc/contract"
import { implement } from "@orpc/server"
import { recordAudit, type AuditInfo } from "./audit.ts"
import { resolveStaff, type StaffActor } from "./auth/staff.ts"
import { appError } from "./errors.ts"

export interface AppUser {
  id: string
  name: string
  email: string
  emailVerified: boolean
  disabled: boolean
  createdAt: Date
}

export interface Context {
  headers: Headers
  ip: string | null
  requestId: string
  staff?: StaffActor
  user?: AppUser
}

/** Website users are an optional module, which registers its own session resolver */
export const appUsers: { resolve?: (headers: Headers) => Promise<AppUser | undefined> } = {}

/**
 * The single path for every procedure: authenticate → authorize → run → audit log.
 * Permission codes are declared in the contract's meta, so handlers don't check them again.
 */
export const os = implement(contract)
  .$context<Context>()
  .use(async ({ context, procedure, path, next }, input) => {
    const { meta, route } = procedure["~orpc"]
    if (meta.audience === "admin") {
      const staff = await resolveStaff(context.headers)
      if (!staff) throw appError("UNAUTHORIZED")
      if (meta.permission !== AUTHENTICATED && !staff.permissions.has(meta.permission ?? ""))
        throw appError("FORBIDDEN")
      context.staff = staff
      // Each step gets its own copy of the context, so handlers report back through a function
      let info: AuditInfo = {}
      const audit = (added: AuditInfo): void => void (info = added)
      const result = await next({ context: { audit } })
      if (route.method !== "GET" && meta.audit !== false)
        await recordAudit({ context, ...info, staff, action: path.slice(1).join("."), input })
      return result
    }
    if (meta.audience === "app") {
      context.user = await appUsers.resolve?.(context.headers)
      if (!context.user) throw appError("UNAUTHORIZED")
    }
    const audit: (added: AuditInfo) => void = () => {} // Only console actions are logged
    return next({ context: { audit } })
  })

export function staffOf(context: Context): StaffActor {
  if (!context.staff) throw appError("UNAUTHORIZED")
  return context.staff
}
export function userOf(context: Context): AppUser {
  if (!context.user) throw appError("UNAUTHORIZED")
  return context.user
}
/** For plain Hono routes (uploads, streaming). Same checks as contract procedures */
export async function requireStaff(headers: Headers, permission: string): Promise<StaffActor> {
  const staff = await resolveStaff(headers)
  if (!staff) throw appError("UNAUTHORIZED")
  if (!staff.permissions.has(permission)) throw appError("FORBIDDEN")
  return staff
}

/** Startup check: every console procedure declares an existing permission and sits in the right group */
export function assertContract() {
  const known = new Set<string>([AUTHENTICATED, ...allPermissions])
  const problems: string[] = []
  const walk = (node: unknown, path: string[]) => {
    if (isContractProcedure(node)) {
      const meta = node["~orpc"].meta as unknown as RouteMeta
      if (meta.audience !== path[0])
        problems.push(`${path.join(".")}: placed under ${path[0]} but declared as ${meta.audience}`)
      if (meta.audience === "admin" && !known.has(meta.permission ?? ""))
        problems.push(`${path.join(".")}: permission "${meta.permission ?? ""}" does not exist`)
    } else if (node && typeof node === "object")
      for (const [key, value] of Object.entries(node)) walk(value, [...path, key])
  }
  walk(contract, [])
  if (problems.length) throw new Error(`Invalid API contract:\n${problems.join("\n")}`)
}
