import { and, eq, lt } from "drizzle-orm"
import { db } from "../../core/db/index.ts"
import { auditLogs, jobs, staffSessions, staffVerifications } from "../../core/db/schema.ts"
import { defineJob } from "../../core/jobs.ts"
import { getSetting } from "../../core/settings.ts"
import { removeAbandonedUploads } from "../../core/storage.ts"

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000)

/** Daily cleanup of expired data */
defineJob({
  name: "system.cleanup",
  schedule: "17 3 * * *",
  async handler() {
    const now = new Date()
    await db.delete(staffSessions).where(lt(staffSessions.expiresAt, now))
    await db.delete(staffVerifications).where(lt(staffVerifications.expiresAt, now))
    await db.delete(jobs).where(and(eq(jobs.status, "done"), lt(jobs.createdAt, daysAgo(7))))
    await removeAbandonedUploads(daysAgo(1))
    await db
      .delete(auditLogs)
      .where(lt(auditLogs.createdAt, daysAgo(await getSetting("audit.retentionDays"))))
  },
})
