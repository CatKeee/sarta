import { and, desc, eq, like, max, or } from "drizzle-orm"
import { contains, countRows, db, paginate, within } from "../../core/db/index.ts"
import { auditLogs } from "../../core/db/schema.ts"
import { os } from "../../core/rpc.ts"

export const handlers = {
  list: os.admin.audit.list.handler(({ input }) => {
    const where = and(
      input.q
        ? or(
            contains(auditLogs.staffName, input.q),
            contains(auditLogs.action, input.q),
            contains(auditLogs.target, input.q),
          )
        : undefined,
      input.staffId ? eq(auditLogs.staffId, input.staffId) : undefined,
      input.module ? like(auditLogs.action, `${input.module}.%`) : undefined,
      within(auditLogs.createdAt, input),
    )
    return paginate(
      input,
      (l, o) =>
        db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.createdAt)).limit(l).offset(o),
      db.select(countRows).from(auditLogs).where(where),
    )
  }),
  people: os.admin.audit.people.handler(async () => {
    // Someone who was renamed has entries under both names
    const name = max(auditLogs.staffName)
    const rows = await db
      .select({ id: auditLogs.staffId, name })
      .from(auditLogs)
      .groupBy(auditLogs.staffId)
      .orderBy(name)
    return rows.map((r) => ({ id: r.id, name: r.name ?? r.id }))
  }),
}
