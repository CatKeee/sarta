import { Avatar, AvatarFallback } from "@app/ui/components/avatar"
import { Button } from "@app/ui/components/button"
import { useQuery } from "@tanstack/react-query"
import { ShieldAlertIcon } from "lucide-react"
import { useNow, useTranslations } from "use-intl"
import { useSettingsDialog } from "@/components/settings-dialog/index"
import { api } from "@/lib/api"
import { endOfDay, startOfDay, toDay, useFormat } from "@/lib/format"
import { useMe } from "@/lib/session"

const timeOfDay = (hour: number) =>
  hour < 5 ? "night" : hour < 11 ? "morning" : hour < 13 ? "noon" : hour < 18 ? "afternoon" : "evening"

export function Greeting() {
  const t = useTranslations("workbench")
  const me = useMe()
  const f = useFormat()
  const now = useNow({ updateInterval: 60_000 })
  const openSettings = useSettingsDialog()
  const day = toDay(now)
  const todos = useQuery(api.admin.workbench.todos.queryOptions()).data
  const events = useQuery(
    api.admin.workbench.events.queryOptions({ input: { from: startOfDay(day), to: endOfDay(day) } }),
  ).data
  const open = todos?.filter((todo) => !todo.done).length
  const summary = [
    f.weekday(now),
    todos && (open ? t("openTodos", { count: open }) : t("noTodos")),
    !!events?.length && t("eventsToday", { count: events.length }),
  ]
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 pb-2">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar className="size-11">
          <AvatarFallback>{me.name.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h2 className="truncate text-xl font-medium">
            {t(`greeting.${timeOfDay(now.getHours())}`, { name: me.name })}
          </h2>
          <p className="text-sm text-muted-foreground">{summary.filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      {!me.twoFactorEnabled && (
        <Button variant="outline" size="sm" title={t("protectHint")} onClick={() => openSettings("security")}>
          <ShieldAlertIcon />
          {t("protect")}
        </Button>
      )}
    </header>
  )
}
