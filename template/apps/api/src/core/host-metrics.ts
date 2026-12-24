import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import { statfs } from "node:fs/promises"
import os from "node:os"
import { promisify } from "node:util"
import { and, asc, eq, gte, lt } from "drizzle-orm"
import { db } from "./db/index.ts"
import { hostMetrics as table } from "./db/schema.ts"
import { env } from "./env.ts"
import { logger } from "./logger.ts"

const HOST = os.hostname()
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const run = promisify(execFile)

export const hostInfo = {
  host: HOST,
  os: `${os.type()} ${os.release()}`,
  arch: process.arch,
  cpuModel: os.cpus()[0]?.model.trim() || "—",
  container:
    existsSync("/.dockerenv") || existsSync("/run/.containerenv") || !!process.env.KUBERNETES_SERVICE_HOST,
}

const percent = (used: number, total: number) =>
  total > 0 ? Math.min(100, Math.max(0, Math.round((used / total) * 1000) / 10)) : 0

function cpuTimes() {
  let idle = 0
  let total = 0
  for (const { times } of os.cpus()) {
    idle += times.idle
    total += times.user + times.nice + times.sys + times.idle + times.irq
  }
  return { idle, total }
}

async function memory() {
  // Inside a container the limit counts, not the size of the machine
  const limit = process.constrainedMemory()
  const total = limit > 0 && limit < os.totalmem() ? limit : os.totalmem()
  let available = process.availableMemory()
  if (process.platform === "darwin") {
    // macOS counts reusable caches as used, which would always look like 99%
    const text = await run("vm_stat").then(
      (r) => r.stdout,
      () => "",
    )
    const page = Number(/page size of (\d+)/.exec(text)?.[1] ?? 0)
    const pages = ["free", "inactive", "speculative", "purgeable"].map((k) =>
      Number(new RegExp(`Pages ${k}:\\s+(\\d+)`).exec(text)?.[1] ?? 0),
    )
    available = Math.max(available, page * pages.reduce((a, b) => a + b, 0))
  }
  const used = Math.max(0, total - available)
  return { total, used, percent: percent(used, total), process: process.memoryUsage().rss }
}

/** The disk that holds the data, which is the one that fills up */
async function disk() {
  const s = await statfs(existsSync(env.DATA_DIR) ? env.DATA_DIR : "/")
  const total = s.blocks * s.bsize
  const used = total - s.bavail * s.bsize
  return { total, used, percent: percent(used, total) }
}

let previous = cpuTimes()
let cpuPercent = 0
async function read() {
  const now = cpuTimes()
  // Between two readings that are too close the counters may not have moved
  if (now.total > previous.total)
    cpuPercent = percent(now.total - previous.total - (now.idle - previous.idle), now.total - previous.total)
  previous = now
  const [memoryUsage, diskUsage] = await Promise.all([memory(), disk()])
  return {
    at: new Date(),
    host: HOST,
    uptime: Math.floor(os.uptime()),
    processUptime: Math.floor(process.uptime()),
    cpu: { percent: cpuPercent, cores: os.cpus().length, load: os.loadavg() },
    memory: memoryUsage,
    disk: diskUsage,
  }
}

/** Everyone who asks within a second shares one reading */
let latest: { at: number; value: ReturnType<typeof read> } | undefined
export function hostMetrics() {
  if (!latest || Date.now() - latest.at > 1000) latest = { at: Date.now(), value: read() }
  return latest.value
}

export async function hostMetricsHistory(host = HOST) {
  const rows = await db
    .select()
    .from(table)
    .where(and(eq(table.host, host), gte(table.at, new Date(Date.now() - DAY))))
    .orderBy(asc(table.at))
  return {
    host,
    points: rows.map((r) => ({ at: r.at, cpu: r.cpu / 10, memory: r.memory / 10, disk: r.disk / 10 })),
  }
}

/** Saves one point and drops those older than a day */
export async function recordHostMetrics() {
  const m = await hostMetrics()
  const tenths = (n: number) => Math.round(n * 10)
  await db.insert(table).values({
    host: HOST,
    at: m.at,
    cpu: tenths(m.cpu.percent),
    memory: tenths(m.memory.percent),
    disk: tenths(m.disk.percent),
  })
  await db.delete(table).where(lt(table.at, new Date(Date.now() - DAY)))
}

let timer: NodeJS.Timeout | undefined
export function startHostMetrics() {
  const record = () =>
    void recordHostMetrics().catch((err) => logger.warn({ err }, "Could not record the host metrics"))
  record()
  timer = setInterval(record, MINUTE)
}
export const stopHostMetrics = () => clearInterval(timer)
