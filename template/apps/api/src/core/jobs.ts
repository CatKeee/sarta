import { Cron } from "croner"
import { and, asc, eq, lt, lte, or } from "drizzle-orm"
import { db } from "./db/index.ts"
import { jobs } from "./db/schema.ts"
import { logger } from "./logger.ts"

/**
 * Durable background jobs stored in the database, no extra service needed. They run at least once, so handlers must be safe to repeat.
 * Define them in <module>.jobs.ts; they are registered at startup.
 */
export interface JobDefinition<T> {
  name: string
  handler: (payload: T, info: { attempt: number }) => Promise<void>
  maxAttempts?: number
  /** Cron expression (UTC). With several replicas each tick still runs once */
  schedule?: string
}

const LEASE_MS = 60_000
const CONCURRENCY = 5
const registry = new Map<string, JobDefinition<any>>()
let running = 0
let stopped = true
let timer: NodeJS.Timeout | undefined
const crons: Cron[] = []

export function defineJob<T>(definition: JobDefinition<T>) {
  if (registry.has(definition.name)) throw new Error(`Duplicate job name: ${definition.name}`)
  registry.set(definition.name, definition)
  return definition
}

export async function enqueue<T>(
  job: JobDefinition<T>,
  payload: T,
  options: { runAt?: Date; dedupeKey?: string } = {},
) {
  await db
    .insert(jobs)
    .values({
      name: job.name,
      payload,
      maxAttempts: job.maxAttempts ?? 5,
      runAt: options.runAt,
      dedupeKey: options.dedupeKey,
    })
    .onConflictDoNothing()
  wake()
}

async function claim() {
  const now = new Date()
  const due = or(
    and(eq(jobs.status, "pending"), lte(jobs.runAt, now)),
    and(eq(jobs.status, "running"), lt(jobs.lockedUntil, now)),
  )
  const [next] = await db.select().from(jobs).where(due).orderBy(asc(jobs.runAt)).limit(1)
  if (!next) return undefined
  // Update on condition of the attempts we just read, so only one process can claim the job
  const [claimed] = await db
    .update(jobs)
    .set({ status: "running", attempts: next.attempts + 1, lockedUntil: new Date(now.getTime() + LEASE_MS) })
    .where(and(eq(jobs.id, next.id), eq(jobs.status, next.status), eq(jobs.attempts, next.attempts)))
    .returning()
  return claimed ?? "raced"
}

async function execute(job: typeof jobs.$inferSelect) {
  const definition = registry.get(job.name)
  const renew = setInterval(() => {
    db.update(jobs)
      .set({ lockedUntil: new Date(Date.now() + LEASE_MS) })
      .where(eq(jobs.id, job.id))
      .catch(() => {})
  }, LEASE_MS / 3)
  try {
    if (!definition) throw new Error(`No job named ${job.name}`)
    await definition.handler(job.payload, { attempt: job.attempts })
    await db
      .update(jobs)
      .set({ status: "done", finishedAt: new Date(), lockedUntil: null, lastError: null })
      .where(eq(jobs.id, job.id))
  } catch (error) {
    const giveUp = job.attempts >= job.maxAttempts
    const delay = Math.min(3600, 5 * 2 ** job.attempts) * 1000
    logger.error({ err: error, job: job.name, id: job.id, attempt: job.attempts, giveUp }, "Job failed")
    await db
      .update(jobs)
      .set({
        status: giveUp ? "failed" : "pending",
        lockedUntil: null,
        runAt: new Date(Date.now() + delay),
        finishedAt: giveUp ? new Date() : null,
        lastError: String(error instanceof Error ? error.message : error).slice(0, 1000),
      })
      .where(eq(jobs.id, job.id))
  } finally {
    clearInterval(renew)
  }
}

async function tick() {
  timer = undefined
  try {
    while (!stopped && running < CONCURRENCY) {
      const job = await claim()
      if (!job) break
      if (job === "raced") continue
      running++
      void execute(job)
        .catch((err) => logger.error({ err }, "Could not save the job status"))
        .finally(() => {
          running--
          wake()
        })
    }
  } catch (err) {
    logger.error({ err }, "Job polling failed")
  }
  if (!stopped && !timer) timer = setTimeout(tick, 2000)
}
function wake() {
  if (stopped) return
  clearTimeout(timer)
  timer = setTimeout(tick, 0)
}

export function startJobs() {
  stopped = false
  for (const job of registry.values())
    if (job.schedule)
      crons.push(
        new Cron(job.schedule, { timezone: "UTC" }, () => {
          const slot = new Date(Math.floor(Date.now() / 1000) * 1000).toISOString()
          enqueue(job, {}, { dedupeKey: `${job.name}@${slot}` }).catch((err) =>
            logger.error({ err }, "Could not enqueue the scheduled job"),
          )
        }),
      )
  wake()
}
/** Stop claiming jobs and wait for running ones to finish (up to 20 seconds) */
export async function stopJobs() {
  stopped = true
  crons.splice(0).forEach((c) => c.stop())
  clearTimeout(timer)
  for (let i = 0; i < 200 && running > 0; i++) await new Promise((r) => setTimeout(r, 100))
}
