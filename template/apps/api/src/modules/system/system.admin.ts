import { readFileSync } from "node:fs"
import path from "node:path"
import { and, count, desc, eq, gte, sql, sum } from "drizzle-orm"
import { cache } from "../../core/cache.ts"
import { dashboardStats } from "../../core/dashboard.ts"
import { contains, countRows, db, paginate } from "../../core/db/index.ts"
import { dialect } from "../../core/db/columns.ts"
import { auditLogs, files, jobs, staff } from "../../core/db/schema.ts"
import { appError } from "../../core/errors.ts"
import { hostInfo, hostMetrics, hostMetricsHistory } from "../../core/host-metrics.ts"
import { os, staffOf } from "../../core/rpc.ts"
import { storageDriver } from "../../core/storage.ts"

const { version } = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../../../../../package.json"), "utf8"),
) as { version: string }

dashboardStats.push(
  { key: "staff", load: async () => (await db.select({ n: count() }).from(staff))[0]!.n },
  { key: "files", load: async () => (await db.select({ n: count() }).from(files))[0]!.n },
  {
    key: "failedJobs",
    load: async () => (await db.select({ n: count() }).from(jobs).where(eq(jobs.status, "failed")))[0]!.n,
  },
)

const DAY = 86_400_000

export const handlers = {
  me: os.admin.system.me.handler(({ context }) => {
    const me = staffOf(context)
    return { ...me, permissions: [...me.permissions] }
  }),
  dashboard: os.admin.system.dashboard.handler(async () => {
    const since = new Date(Math.floor(Date.now() / DAY) * DAY - 13 * DAY)
    const [stats, rows] = await Promise.all([
      Promise.all(dashboardStats.map(async ({ key, load }) => ({ key, value: await load() }))),
      db
        .select({ at: auditLogs.createdAt })
        .from(auditLogs)
        .where(gte(auditLogs.createdAt, since))
        .limit(20_000),
    ])
    const days = Array.from({ length: 14 }, (_, i) =>
      new Date(since.getTime() + i * DAY).toISOString().slice(0, 10),
    )
    const counts = Map.groupBy(rows, (r) => r.at.toISOString().slice(0, 10))
    return { stats, activity: days.map((date) => ({ date, count: counts.get(date)?.length ?? 0 })) }
  }),
  info: os.admin.system.info.handler(async () => {
    const start = performance.now()
    await db.select({ one: sql`1` }).from(sql`(select 1) as probe`)
    const databaseMs = Math.round((performance.now() - start) * 10) / 10
    const [stored] = await db.select({ count: count(), bytes: sum(files.size) }).from(files)
    return {
      version,
      node: process.version,
      database: dialect,
      databaseMs,
      storage: storageDriver,
      cache: cache.driver,
      files: { count: stored!.count, bytes: Number(stored!.bytes ?? 0) },
      ...hostInfo,
    }
  }),
  metrics: os.admin.system.metrics.handler(() => hostMetrics()),
  metricsHistory: os.admin.system.metricsHistory.handler(({ input }) => hostMetricsHistory(input.host)),
  jobs: os.admin.system.jobs.handler(({ input }) => {
    const where = and(
      input.status ? eq(jobs.status, input.status) : undefined,
      input.q ? contains(jobs.name, input.q) : undefined,
    )
    return paginate(
      input,
      (limit, offset) =>
        db.select().from(jobs).where(where).orderBy(desc(jobs.createdAt)).limit(limit).offset(offset),
      db.select(countRows).from(jobs).where(where),
    )
  }),
  retryJob: os.admin.system.retryJob.handler(async ({ input }) => {
    const rows = await db
      .update(jobs)
      .set({ status: "pending", attempts: 0, runAt: new Date(), finishedAt: null })
      .where(and(eq(jobs.id, input.id), eq(jobs.status, "failed")))
      .returning({ id: jobs.id })
    if (rows.length === 0) throw appError("NOT_FOUND")
    return { ok: true as const }
  }),
}
