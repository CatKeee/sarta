import { readFileSync } from "node:fs"
import path from "node:path"
import { and, count, desc, eq, gte, sql, sum } from "drizzle-orm"
import { cache } from "../../core/cache.ts"
import { dashboardStats } from "../../core/dashboard.ts"
import { contains, countRows, db, paginate, within } from "../../core/db/index.ts"
import { dialect } from "../../core/db/columns.ts"
import { auditLogs, files, jobs, staff } from "../../core/db/schema.ts"
import { appError } from "../../core/errors.ts"
import { hostInfo, hostMetrics, hostMetricsHistory } from "../../core/host-metrics.ts"
import { os, staffOf } from "../../core/rpc.ts"
import { storageDriver } from "../../core/storage.ts"
import { newsSources, todayStats } from "../../core/workbench.ts"

const { version } = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../../../../../package.json"), "utf8"),
) as { version: string }

dashboardStats.push(
  {
    key: "staff",
    permission: "staff:read",
    load: async () => (await db.select({ n: count() }).from(staff))[0]!.n,
  },
  {
    key: "files",
    permission: "file:read",
    load: async () => (await db.select({ n: count() }).from(files))[0]!.n,
  },
  {
    key: "failedJobs",
    permission: "job:read",
    load: async () => (await db.select({ n: count() }).from(jobs).where(eq(jobs.status, "failed")))[0]!.n,
  },
)

const failed = eq(jobs.status, "failed")
todayStats.push({
  key: "failedJobs",
  order: 40,
  permission: "job:read",
  load: async (from, to) =>
    (
      await db
        .select({ n: count() })
        .from(jobs)
        .where(and(failed, within(jobs.finishedAt, { from, to })))
    )[0]!.n,
})
newsSources.push({
  kind: "jobFailed",
  permission: "job:read",
  load: async (since, limit) =>
    (
      await db
        .select({ id: jobs.id, title: jobs.name, at: jobs.finishedAt })
        .from(jobs)
        .where(and(failed, gte(jobs.finishedAt, since)))
        .orderBy(desc(jobs.finishedAt))
        .limit(limit)
    ).map((r) => ({ ...r, at: r.at! })),
})

const DAY = 86_400_000
/** Console actions per day, the last 14 days */
async function dailyActions() {
  const since = new Date(Math.floor(Date.now() / DAY) * DAY - 13 * DAY)
  const rows = await db
    .select({ at: auditLogs.createdAt })
    .from(auditLogs)
    .where(gte(auditLogs.createdAt, since))
    .limit(20_000)
  const counts = Map.groupBy(rows, (r) => r.at.toISOString().slice(0, 10))
  return Array.from({ length: 14 }, (_, i) => {
    const date = new Date(since.getTime() + i * DAY).toISOString().slice(0, 10)
    return { date, count: counts.get(date)?.length ?? 0 }
  })
}

export const handlers = {
  me: os.admin.system.me.handler(({ context }) => {
    const me = staffOf(context)
    return { ...me, permissions: [...me.permissions] }
  }),
  dashboard: os.admin.system.dashboard.handler(async ({ context }) => {
    const { permissions } = staffOf(context)
    const [stats, activity] = await Promise.all([
      Promise.all(
        dashboardStats
          .filter((s) => permissions.has(s.permission))
          .map(async ({ key, load }) => ({ key, value: await load() })),
      ),
      permissions.has("audit:read") ? dailyActions() : null,
    ])
    return { stats, activity }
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
      within(jobs.runAt, input),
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
