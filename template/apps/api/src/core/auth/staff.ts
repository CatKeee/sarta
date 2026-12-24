import { allPermissions } from "@app/contract"
import { APIError, betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { hashPassword } from "better-auth/crypto"
import { twoFactor } from "better-auth/plugins"
import { and, eq } from "drizzle-orm"
import { cache } from "../cache.ts"
import { deriveKey } from "../crypto.ts"
import { dialect } from "../db/columns.ts"
import { db, type Tx } from "../db/index.ts"
import {
  roles,
  staff,
  staffAccounts,
  staffRoles,
  staffSessions,
  staffTwoFactors,
  staffVerifications,
} from "../db/schema.ts"
import { env } from "../env.ts"
import { appError } from "../errors.ts"
import { sharedAuthOptions } from "./shared.ts"

/** Staff login. No sign-up: accounts are only created in the console or on the command line */
export const staffAuth = betterAuth({
  ...sharedAuthOptions(env.ADMIN_URL, "staff"),
  appName: "Console",
  basePath: "/api/auth/admin",
  secret: deriveKey("staff-auth").toString("hex"),
  database: drizzleAdapter(db, {
    provider: dialect,
    schema: {
      user: staff,
      session: staffSessions,
      account: staffAccounts,
      verification: staffVerifications,
      twoFactor: staffTwoFactors,
    },
  }),
  user: {
    additionalFields: {
      disabled: { type: "boolean", input: false },
      isSuper: { type: "boolean", input: false },
    },
  },
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 8, maxPasswordLength: 128 },
  plugins: [twoFactor()],
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const [row] = await db
            .select({ disabled: staff.disabled })
            .from(staff)
            .where(eq(staff.id, session.userId))
          if (!row || row.disabled)
            throw new APIError("FORBIDDEN", { code: "ACCOUNT_DISABLED", message: "Account disabled" })
        },
      },
    },
  },
})

export interface StaffActor {
  id: string
  name: string
  email: string
  isSuper: boolean
  twoFactorEnabled: boolean
  permissions: ReadonlySet<string>
}

const permissionKey = (staffId: string) => `perms:${staffId}`

async function permissionsOf(staffId: string): Promise<string[]> {
  const hit = await cache.get<string[]>(permissionKey(staffId))
  if (hit) return hit
  const rows = await db
    .select({ permissions: roles.permissions })
    .from(staffRoles)
    .innerJoin(roles, eq(roles.id, staffRoles.roleId))
    .where(eq(staffRoles.staffId, staffId))
  const known = new Set<string>(allPermissions)
  const result = [...new Set(rows.flatMap((r) => r.permissions))].filter((p) => known.has(p))
  await cache.set(permissionKey(staffId), result, 30)
  return result
}
/** Call after a role or a person's access changes, so it takes effect immediately */
export const forgetPermissions = (...staffIds: string[]) => cache.del(...staffIds.map(permissionKey))

export async function resolveStaff(headers: Headers): Promise<StaffActor | undefined> {
  const session = await staffAuth.api.getSession({ headers })
  if (!session || session.user.disabled) return undefined
  const { id, name, email, twoFactorEnabled } = session.user
  const isSuper = session.user.isSuper === true
  return {
    id,
    name,
    email,
    isSuper,
    twoFactorEnabled: !!twoFactorEnabled,
    permissions: new Set(isSuper ? allPermissions : await permissionsOf(id)),
  }
}

/** You can't grant permissions you don't have; otherwise anyone who can edit roles could make themselves an admin */
export function assertCanGrant(actor: StaffActor, permissions: string[]) {
  if (!actor.isSuper && permissions.some((p) => !actor.permissions.has(p)))
    throw appError("PERMISSION_ESCALATION", 403)
}

export async function createStaff(
  tx: Tx,
  input: { name: string; email: string; password: string; isSuper?: boolean },
) {
  const [row] = await tx
    .insert(staff)
    .values({
      name: input.name,
      email: input.email.toLowerCase(),
      emailVerified: true,
      isSuper: input.isSuper ?? false,
    })
    .returning()
  await tx.insert(staffAccounts).values({
    userId: row!.id,
    accountId: row!.id,
    providerId: "credential",
    password: await hashPassword(input.password),
  })
  return row!
}

export async function setStaffPassword(tx: Tx, staffId: string, password: string, resetTwoFactor: boolean) {
  await tx
    .update(staffAccounts)
    .set({ password: await hashPassword(password) })
    .where(and(eq(staffAccounts.userId, staffId), eq(staffAccounts.providerId, "credential")))
  if (resetTwoFactor) {
    await tx.delete(staffTwoFactors).where(eq(staffTwoFactors.userId, staffId))
    await tx.update(staff).set({ twoFactorEnabled: false }).where(eq(staff.id, staffId))
  }
  await tx.delete(staffSessions).where(eq(staffSessions.userId, staffId))
}
