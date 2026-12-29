import { Alert, AlertAction, AlertDescription, AlertTitle } from "@app/ui/components/alert"
import { Button } from "@app/ui/components/button"
import { Card, CardContent, CardHeader, CardTitle } from "@app/ui/components/card"
import { Skeleton } from "@app/ui/components/skeleton"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { HouseIcon, ShieldAlertIcon } from "lucide-react"
import { useNow, useTranslations } from "use-intl"
import { useNavItems } from "@/components/app-shell"
import { ErrorState, Page, PageBody } from "@/components/page"
import { useSettingsDialog } from "@/components/settings-dialog/index"
import { TodoCard } from "@/components/workbench/todos"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { useMe } from "@/lib/session"

/**
 * Where everyone lands after signing in. No permission is needed, so it only shows what belongs to the person:
 * their pages, to-dos and own actions. Figures about the site go on the dashboard.
 */
export const Route = createFileRoute("/_app/")({
  staticData: { nav: { title: "workbench", group: "overview", order: 0, icon: HouseIcon } },
  component: Workbench,
})

function Workbench() {
  const t = useTranslations("workbench")
  const me = useMe()
  const openSettings = useSettingsDialog()
  return (
    <Page title={t("title")}>
      <PageBody className="max-w-6xl">
        <Greeting />
        {!me.twoFactorEnabled && (
          <Alert role="note">
            <ShieldAlertIcon />
            <AlertTitle>{t("protect.title")}</AlertTitle>
            <AlertDescription>{t("protect.body")}</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={() => openSettings("security")}>
                {t("protect.action")}
              </Button>
            </AlertAction>
          </Alert>
        )}
        <Shortcuts />
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <TodoCard />
          <RecentCard />
        </div>
      </PageBody>
    </Page>
  )
}

function Greeting() {
  const t = useTranslations()
  const me = useMe()
  const f = useFormat()
  const now = useNow({ updateInterval: 60_000 })
  const { data } = useQuery(api.admin.workbench.overview.queryOptions())
  const hour = now.getHours()
  const time = hour < 5 || hour >= 18 ? "evening" : hour < 12 ? "morning" : "afternoon"
  const roles = me.isSuper ? [t("staff.super")] : (data?.roles ?? [])
  return (
    <header className="flex flex-col gap-1">
      <h2 className="text-2xl font-semibold text-balance">
        {t(`workbench.greeting.${time}`, { name: me.name })}
      </h2>
      <p className="text-sm text-muted-foreground">{[f.weekday(now), ...roles].join(" · ")}</p>
    </header>
  )
}

function Shortcuts() {
  const t = useTranslations()
  const items = useNavItems().filter((item) => item.to !== "/")
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium">{t("workbench.shortcuts")}</h2>
      {items.length ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
          {items.map(({ to, title, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="flex h-full items-center gap-2.5 rounded-lg border bg-card p-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                {t(`${title}.title`)}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("workbench.noShortcuts")}</p>
      )}
    </section>
  )
}

function RecentCard() {
  const t = useTranslations()
  const f = useFormat()
  const { data, error, refetch } = useQuery(api.admin.workbench.overview.queryOptions())
  /** "posts.publish" reads as "Posts · Publish". Modules without texts of their own show the code */
  const label = (action: string) => {
    const [module, verb] = action.split(".")
    const title = `${module}.title`
    const key = `workbench.verbs.${verb}`
    return t.has(title as never) && t.has(key as never) ? `${t(title as never)} · ${t(key as never)}` : action
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("workbench.recent.title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {error && !data ? (
          <ErrorState error={error} retry={() => void refetch()} />
        ) : !data ? (
          <Skeleton className="h-32 w-full" />
        ) : data.recent.length ? (
          <ul className="divide-y">
            {data.recent.map((row) => (
              <li key={row.id} className="flex items-baseline gap-4 py-2 first:pt-0 last:pb-0">
                <span className="min-w-0 flex-1 truncate">
                  {label(row.action)}
                  {row.target && <span className="ml-2 text-muted-foreground">{row.target}</span>}
                </span>
                <time
                  dateTime={row.createdAt.toISOString()}
                  className="shrink-0 text-xs text-muted-foreground"
                >
                  {f.dateTime(row.createdAt)}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-muted-foreground">{t("workbench.recent.empty")}</p>
        )}
      </CardContent>
    </Card>
  )
}
