import { and, desc, gte, lte, or } from "drizzle-orm"
import { contains, countRows, db, paginate } from "../../core/db/index.ts"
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
      input.from ? gte(auditLogs.createdAt, input.from) : undefined,
      input.to ? lte(auditLogs.createdAt, input.to) : undefined,
    )
    return paginate(
      input,
      (l, o) =>
        db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.createdAt)).limit(l).offset(o),
      db.select(countRows).from(auditLogs).where(where),
    )
  }),
}
