import type { ApiOutputs } from "@app/contract"
import { Badge } from "@app/ui/components/badge"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@app/ui/components/chart"
import { Progress } from "@app/ui/components/progress"
import { Skeleton } from "@app/ui/components/skeleton"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { ServerIcon } from "lucide-react"
import { useMemo, type ReactNode } from "react"
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import { useFormatter, useTranslations } from "use-intl"
import { ErrorState, Page, PageBody } from "@/components/page"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"

export const Route = createFileRoute("/_app/system")({
  staticData: {
    nav: { title: "system", group: "system", order: 40, icon: ServerIcon, permission: "system:read" },
  },
  component: SystemPage,
})
type Metrics = ApiOutputs["admin"]["system"]["metrics"]
type Info = ApiOutputs["admin"]["system"]["info"]

function SystemPage() {
  const t = useTranslations("system")
  const formatter = useFormatter()
  const info = useQuery(api.admin.system.info.queryOptions({ refetchInterval: 60_000 }))
  // Pauses by itself while the browser tab is in the background
  const metrics = useQuery(api.admin.system.metrics.queryOptions({ refetchInterval: 3000 }))
  const { data } = metrics
  const error = info.error ?? metrics.error
  if (error && (!info.data || !data))
    return (
      <Page title={t("title")}>
        <ErrorState
          error={error}
          retry={() => {
            void info.refetch()
            void metrics.refetch()
          }}
        />
      </Page>
    )
  return (
    <Page
      title={t("title")}
      description={t("description")}
      actions={
        data && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("updated", { time: formatter.dateTime(data.at, { timeStyle: "medium" }) })}
          </span>
        )
      }
    >
      <PageBody>
        {data ? <Usage metrics={data} /> : <Skeleton className="h-36 w-full" />}
        {data ? <Trend host={data.host} /> : <Skeleton className="h-72 w-full" />}
        {info.data && data ? (
          <Details info={info.data} metrics={data} />
        ) : (
          <Skeleton className="h-64 w-full" />
        )}
      </PageBody>
    </Page>
  )
}

const levelOf = (percent: number) => (percent >= 90 ? "high" : percent >= 75 ? "warn" : "ok")
const bars = {
  ok: "",
  warn: "**:data-[slot=progress-indicator]:bg-warning",
  high: "**:data-[slot=progress-indicator]:bg-destructive",
}

function Usage({ metrics: { cpu, memory, disk } }: { metrics: Metrics }) {
  const t = useTranslations("system")
  const f = useFormat()
  const load = cpu.load.map((n) => n.toFixed(2)).join(" / ")
  const used = (m: { used: number; total: number }) =>
    t("usage", { used: f.bytes(m.used), total: f.bytes(m.total) })
  return (
    <section className="grid gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-3">
      {[
        // Windows has no load average and always reports zeros
        {
          key: "cpu" as const,
          percent: cpu.percent,
          lines: [t("cores", { count: cpu.cores }), cpu.load.some(Boolean) && t("load", { values: load })],
        },
        {
          key: "ram" as const,
          percent: memory.percent,
          lines: [used(memory), t("process", { size: f.bytes(memory.process) })],
        },
        { key: "disk" as const, percent: disk.percent, lines: [used(disk)] },
      ].map(({ key, percent, lines }) => {
        const level = levelOf(percent)
        return (
          <div key={key} className="flex flex-col gap-3 bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm text-muted-foreground">{t(key)}</h2>
              <Badge
                variant={level === "high" ? "destructive" : "outline"}
                className={level === "warn" ? "border-warning text-warning" : undefined}
              >
                {t(`level.${level}`)}
              </Badge>
            </div>
            <span className="text-2xl font-semibold tabular-nums">{percent.toFixed(1)}%</span>
            <Progress value={percent} aria-label={t(key)} className={bars[level]} />
            <p className="text-xs text-muted-foreground tabular-nums">{lines.filter(Boolean).join(" · ")}</p>
          </div>
        )
      })}
    </section>
  )
}

const DAY = 86_400_000
function Trend({ host }: { host: string }) {
  const t = useTranslations("system")
  const formatter = useFormatter()
  const { data } = useQuery(
    api.admin.system.metricsHistory.queryOptions({ input: { host }, refetchInterval: 60_000 }),
  )
  const rows = useMemo(() => {
    const result: { at: number; cpu: number | null; memory: number | null }[] = []
    for (const p of data?.points ?? []) {
      const at = p.at.getTime()
      const last = result.at(-1)
      // While the app was down there are no readings; leave a gap instead of drawing a line across
      if (last && at - last.at > 180_000) result.push({ at: last.at + 1, cpu: null, memory: null })
      result.push({ at, cpu: p.cpu, memory: p.memory })
    }
    return result
  }, [data])
  // Not chart-1: it follows the chosen palette and may look like chart-2
  const series = [
    { key: "cpu" as const, label: t("cpu"), color: "var(--chart-2)" },
    { key: "memory" as const, label: t("ram"), color: "var(--chart-3)" },
  ]
  const time = (at: number) => formatter.dateTime(new Date(at), { timeStyle: "short" })
  const end = rows.at(-1)?.at ?? 0
  return (
    <section className="flex flex-col gap-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="font-medium">
          {t("trend")} <span className="text-xs font-normal text-muted-foreground">{t("trendHint")}</span>
        </h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
          {series.map(({ key, label, color }) => {
            const values = rows.flatMap((r) => r[key] ?? [])
            const avg = values.reduce((a, b) => a + b, 0) / (values.length || 1)
            const max = values.reduce((a, b) => Math.max(a, b), 0)
            return (
              <li key={key} className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded-full" style={{ background: color }} />
                {label}
                {values.length > 0 && (
                  <span className="text-muted-foreground tabular-nums">
                    {t("stats", { avg: `${avg.toFixed(0)}%`, max: `${max.toFixed(0)}%` })}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      {!data ? (
        <Skeleton className="h-56 w-full" />
      ) : rows.length < 3 ? (
        <p className="grid h-56 place-items-center text-center text-sm text-muted-foreground">
          {t("noTrend")}
        </p>
      ) : (
        <ChartContainer
          className="aspect-auto h-56 w-full"
          config={Object.fromEntries(series.map(({ key, label, color }) => [key, { label, color }]))}
        >
          <LineChart data={rows} accessibilityLayer margin={{ left: 0, right: 8, top: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="at"
              type="number"
              scale="time"
              // A fresh server shows what it has, stretched to an hour at least
              domain={[Math.max(end - DAY, Math.min(rows[0]!.at, end - 3_600_000)), end]}
              tickLine={false}
              axisLine={false}
              minTickGap={48}
              tickFormatter={time}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              width={40}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `${v}%`}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(_, items) => time(Number(items[0]?.payload?.at))}
                  indicator="line"
                />
              }
            />
            {series.map(({ key }) => (
              <Line
                key={key}
                dataKey={key}
                type="linear"
                stroke={`var(--color-${key})`}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ChartContainer>
      )}
    </section>
  )
}

const databases: Record<string, string> = { pg: "PostgreSQL", sqlite: "SQLite" }
function Details({ info, metrics }: { info: Info; metrics: Metrics }) {
  const t = useTranslations("system")
  const f = useFormat()
  const duration = (seconds: number) =>
    t("duration", {
      days: Math.floor(seconds / 86_400),
      hours: String(Math.floor(seconds / 3600) % 24),
      minutes: String(Math.floor(seconds / 60) % 60),
    })
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <List
        title={t("hostInfo")}
        note={info.container && t("containerHint")}
        rows={[
          [t("host"), info.host],
          [t("environment"), t(info.container ? "container" : "physical")],
          [t("os"), info.os],
          [t("arch"), info.arch],
          [t("cpuModel"), info.cpuModel],
          [t("uptime"), duration(metrics.uptime)],
        ]}
      />
      <List
        title={t("appInfo")}
        rows={[
          [t("version"), info.version],
          [t("node"), info.node],
          [
            t("database"),
            t("latency", { name: databases[info.database] ?? info.database, ms: String(info.databaseMs) }),
          ],
          [t("cache"), info.cache === "redis" ? "Redis" : t("ram")],
          [
            t("storage"),
            t("storageUsed", {
              driver: info.storage === "s3" ? "S3" : t("storageLocal"),
              count: info.files.count,
              size: f.bytes(info.files.bytes),
            }),
          ],
          [t("appUptime"), duration(metrics.processUptime)],
        ]}
      />
    </div>
  )
}

function List({ title, rows, note }: { title: string; rows: [string, ReactNode][]; note?: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-medium">{title}</h2>
      <dl className="divide-y rounded-lg border bg-card">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
            <dt className="shrink-0 text-muted-foreground">{k}</dt>
            <dd className="min-w-0 text-right break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </section>
  )
}
