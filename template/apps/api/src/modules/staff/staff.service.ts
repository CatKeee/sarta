import { and, count, desc, eq, inArray, or } from "drizzle-orm"
import type { ApiInputs } from "@app/contract"
import {
  assertCanGrant,
  createStaff,
  forgetPermissions,
  setStaffPassword,
  type StaffActor,
} from "../../core/auth/staff.ts"
import { contains, countRows, db, paginate, type Tx } from "../../core/db/index.ts"
import { roles, staff, staffRoles, staffSessions } from "../../core/db/schema.ts"
import { appError, found } from "../../core/errors.ts"

type Inputs = ApiInputs["admin"]["staff"]

export async function listStaff(input: Inputs["list"] & { page: number; pageSize: number }) {
  const where = and(
    input.q ? or(contains(staff.name, input.q), contains(staff.email, input.q)) : undefined,
    input.disabled === undefined ? undefined : eq(staff.disabled, input.disabled),
    input.twoFactorEnabled === undefined ? undefined : eq(staff.twoFactorEnabled, input.twoFactorEnabled),
    input.isSuper === undefined ? undefined : eq(staff.isSuper, input.isSuper),
    input.roleId
      ? inArray(
          staff.id,
          db.select({ id: staffRoles.staffId }).from(staffRoles).where(eq(staffRoles.roleId, input.roleId)),
        )
      : undefined,
  )
  const page = await paginate(
    input,
    (l, o) => db.select().from(staff).where(where).orderBy(desc(staff.createdAt)).limit(l).offset(o),
    db.select(countRows).from(staff).where(where),
  )
  const ids = page.items.map((s) => s.id)
  const links = ids.length
    ? await db
        .select({ staffId: staffRoles.staffId, id: roles.id, name: roles.name })
        .from(staffRoles)
        .innerJoin(roles, eq(roles.id, staffRoles.roleId))
        .where(inArray(staffRoles.staffId, ids))
    : []
  return {
    total: page.total,
    items: page.items.map((s) => ({
      ...s,
      roles: links.filter((l) => l.staffId === s.id).map(({ id, name }) => ({ id, name })),
    })),
  }
}

/** Only super admins can manage super admins, and nobody can manage people with more access than themselves */
async function manageable(actor: StaffActor, id: string) {
  const [target] = await db.select().from(staff).where(eq(staff.id, id))
  found(target)
  if (actor.isSuper) return target!
  if (target!.isSuper) throw appError("FORBIDDEN")
  const held = await db
    .select({ permissions: roles.permissions })
    .from(staffRoles)
    .innerJoin(roles, eq(roles.id, staffRoles.roleId))
    .where(eq(staffRoles.staffId, id))
  assertCanGrant(
    actor,
    held.flatMap((r) => r.permissions),
  )
  return target!
}

async function assignRoles(tx: Tx, actor: StaffActor, staffId: string, roleIds: string[]) {
  const ids = [...new Set(roleIds)]
  const picked = ids.length ? await tx.select().from(roles).where(inArray(roles.id, ids)) : []
  if (picked.length !== ids.length) throw appError("NOT_FOUND")
  assertCanGrant(
    actor,
    picked.flatMap((r) => r.permissions),
  )
  await tx.delete(staffRoles).where(eq(staffRoles.staffId, staffId))
  if (ids.length) await tx.insert(staffRoles).values(ids.map((roleId) => ({ staffId, roleId })))
}

async function assertEmailFree(tx: Tx, email: string, exceptId?: string) {
  const [row] = await tx.select({ id: staff.id }).from(staff).where(eq(staff.email, email.toLowerCase()))
  if (row && row.id !== exceptId) throw appError("EMAIL_TAKEN", 409)
}

export function addStaff(actor: StaffActor, input: Inputs["create"]) {
  return db.transaction(async (tx) => {
    await assertEmailFree(tx, input.email)
    const row = await createStaff(tx, input)
    await assignRoles(tx, actor, row.id, input.roleIds)
    return row
  })
}

export async function updateStaff(
  actor: StaffActor,
  { id, roleIds, disabled, name, email }: Inputs["update"],
) {
  const target = await manageable(actor, id)
  if (id === actor.id && (disabled || roleIds)) throw appError("CANNOT_MODIFY_SELF", 409)
  await db.transaction(async (tx) => {
    if (email) await assertEmailFree(tx, email, id)
    if (disabled && target.isSuper) await assertAnotherSuper(tx)
    if (name || email || disabled !== undefined)
      await tx.update(staff).set({ name, email: email?.toLowerCase(), disabled }).where(eq(staff.id, id))
    if (roleIds) await assignRoles(tx, actor, id, roleIds)
    if (disabled) await tx.delete(staffSessions).where(eq(staffSessions.userId, id))
  })
  await forgetPermissions(id)
}

async function assertAnotherSuper(tx: Tx) {
  const [row] = await tx
    .select({ n: count() })
    .from(staff)
    .where(and(eq(staff.isSuper, true), eq(staff.disabled, false)))
  if (row!.n <= 1) throw appError("LAST_SUPER_ADMIN", 409)
}

export async function resetPassword(
  actor: StaffActor,
  input: { id: string; password: string; resetTwoFactor: boolean },
) {
  await manageable(actor, input.id)
  await db.transaction((tx) => setStaffPassword(tx, input.id, input.password, input.resetTwoFactor))
}

export async function removeStaff(actor: StaffActor, id: string) {
  const target = await manageable(actor, id)
  if (id === actor.id) throw appError("CANNOT_MODIFY_SELF", 409)
  await db.transaction(async (tx) => {
    if (target.isSuper && !target.disabled) await assertAnotherSuper(tx)
    await tx.delete(staff).where(eq(staff.id, id))
  })
  await forgetPermissions(id)
  return target
}
