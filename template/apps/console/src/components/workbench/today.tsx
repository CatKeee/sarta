import { Skeleton } from "@app/ui/components/skeleton"
import { useQuery } from "@tanstack/react-query"
import { MinusIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react"
import { useNow, useTranslations } from "use-intl"
import { api } from "@/lib/api"
import { startOfDay, toDay, useFormat } from "@/lib/format"

/** Today so far, next to the same hours yesterday. The server only answers with figures the person may read */
export function TodayStats() {
  const t = useTranslations("workbench")
  const f = useFormat()
  const day = toDay(useNow({ updateInterval: 60_000 }))
  const { data, isPending } = useQuery(
    api.admin.workbench.today.queryOptions({ input: { since: startOfDay(day) }, refetchInterval: 60_000 }),
  )
  const grid = "grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3"
  if (isPending)
    return (
      <div className={grid}>
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-24" />
        ))}
      </div>
    )
  // Without any figures, or without an answer, the rest of the page is still useful
  if (!data?.length) return null
  return (
    <dl className={grid}>
      {data.map(({ key, value, previous }) => {
        const change = value - previous
        const Icon = change > 0 ? TrendingUpIcon : change < 0 ? TrendingDownIcon : MinusIcon
        return (
          <div key={key} className="flex flex-col gap-1 rounded-xl border bg-muted/60 p-3">
            <dt className="text-sm text-muted-foreground">{t(`today.${key}` as never)}</dt>
            <dd className="text-2xl font-medium tabular-nums">{f.number(value)}</dd>
            <dd className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
              <Icon className="size-3.5 shrink-0" />
              {change ? t("change", { change }) : t("noChange")}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
