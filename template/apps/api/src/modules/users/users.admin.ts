import { and, count, desc, eq, gte, or } from "drizzle-orm"
import { dashboardStats } from "../../core/dashboard.ts"
import { contains, countRows, db, paginate, within } from "../../core/db/index.ts"
import { found } from "../../core/errors.ts"
import { os } from "../../core/rpc.ts"
import { newsSources, todayStats } from "../../core/workbench.ts"
import { users, userSessions } from "./users.table.ts"

dashboardStats.push({
  key: "users",
  permission: "user:read",
  load: async () => (await db.select({ n: count() }).from(users))[0]!.n,
})
todayStats.push({
  key: "newUsers",
  order: 10,
  permission: "user:read",
  load: async (from, to) =>
    (await db.select({ n: count() }).from(users).where(within(users.createdAt, { from, to })))[0]!.n,
})
newsSources.push({
  kind: "userJoined",
  permission: "user:read",
  load: (since, limit) =>
    db
      .select({ id: users.id, title: users.name, at: users.createdAt })
      .from(users)
      .where(gte(users.createdAt, since))
      .orderBy(desc(users.createdAt))
      .limit(limit),
})

export const handlers = {
  list: os.admin.users.list.handler(({ input }) => {
    const where = and(
      input.q ? or(contains(users.name, input.q), contains(users.email, input.q)) : undefined,
      input.disabled === undefined ? undefined : eq(users.disabled, input.disabled),
      input.emailVerified === undefined ? undefined : eq(users.emailVerified, input.emailVerified),
      within(users.createdAt, input),
    )
    return paginate(
      input,
      (l, o) => db.select().from(users).where(where).orderBy(desc(users.createdAt)).limit(l).offset(o),
      db.select(countRows).from(users).where(where),
    )
  }),
  setDisabled: os.admin.users.setDisabled.handler(async ({ input, context }) => {
    const row = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(users)
        .set({ disabled: input.disabled })
        .where(eq(users.id, input.id))
        .returning()
      if (input.disabled) await tx.delete(userSessions).where(eq(userSessions.userId, input.id))
      return updated
    })
    context.audit({ target: found(row).email })
    return { ok: true as const }
  }),
}
