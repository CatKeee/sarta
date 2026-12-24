import { count, eq } from "drizzle-orm"
import { assertCanGrant, forgetPermissions } from "../../core/auth/staff.ts"
import { db } from "../../core/db/index.ts"
import { roles, staffRoles } from "../../core/db/schema.ts"
import { appError, found } from "../../core/errors.ts"
import { os, staffOf, type Context } from "../../core/rpc.ts"

const membersOf = async (roleId: string) =>
  (await db.select({ id: staffRoles.staffId }).from(staffRoles).where(eq(staffRoles.roleId, roleId))).map(
    (r) => r.id,
  )

async function assertNameFree(name: string, exceptId?: string) {
  const [row] = await db.select({ id: roles.id }).from(roles).where(eq(roles.name, name))
  if (row && row.id !== exceptId) throw appError("ROLE_NAME_TAKEN", 409)
}
async function manageable(context: Context, id: string) {
  const [role] = await db.select().from(roles).where(eq(roles.id, id))
  assertCanGrant(staffOf(context), found(role).permissions)
  return role!
}

export const handlers = {
  list: os.admin.roles.list.handler(async () => {
    const [rows, counts] = await Promise.all([
      db.select().from(roles).orderBy(roles.createdAt),
      db.select({ roleId: staffRoles.roleId, n: count() }).from(staffRoles).groupBy(staffRoles.roleId),
    ])
    return rows.map((r) => ({ ...r, staffCount: counts.find((c) => c.roleId === r.id)?.n ?? 0 }))
  }),
  create: os.admin.roles.create.handler(async ({ input, context }) => {
    assertCanGrant(staffOf(context), input.permissions)
    await assertNameFree(input.name)
    const [row] = await db.insert(roles).values(input).returning()
    context.audit({ target: input.name })
    return { id: row!.id }
  }),
  update: os.admin.roles.update.handler(async ({ input: { id, ...values }, context }) => {
    await manageable(context, id)
    assertCanGrant(staffOf(context), values.permissions)
    await assertNameFree(values.name, id)
    await db.update(roles).set(values).where(eq(roles.id, id))
    await forgetPermissions(...(await membersOf(id)))
    return { ok: true as const }
  }),
  remove: os.admin.roles.remove.handler(async ({ input, context }) => {
    const role = await manageable(context, input.id)
    const members = await membersOf(input.id)
    if (members.length) throw appError("ROLE_IN_USE", 409, { count: members.length })
    await db.delete(roles).where(eq(roles.id, input.id))
    context.audit({ target: role.name })
    return { ok: true as const }
  }),
}
