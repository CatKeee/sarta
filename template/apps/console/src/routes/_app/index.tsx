import { Button } from "@app/ui/components/button"
import { Card, CardContent, CardHeader, CardTitle } from "@app/ui/components/card"
import { createFileRoute, Link } from "@tanstack/react-router"
import { ChevronRightIcon, HouseIcon } from "lucide-react"
import { useNow, useTranslations } from "use-intl"
import { useNavItems } from "@/components/app-shell"
import { Page, PageBody } from "@/components/page"
import { useSettingsDialog, type SettingsSectionKey } from "@/components/settings-dialog/index"
import { TodoCard } from "@/components/workbench/todos"
import { useFormat } from "@/lib/format"
import { useCan, useMe } from "@/lib/session"
import { byVisits } from "@/lib/visits"

/** As many as fill two rows. The menu already lists every page, so this must not become a second one */
const FREQUENT = 6

/**
 * Where everyone lands after signing in, whatever their role. It holds things to use, not data: main actions, the pages
 * this person opens most, their own to-dos and account. Records and numbers of other modules belong on those pages.
 */
export const Route = createFileRoute("/_app/")({
  staticData: { nav: { title: "workbench", group: "overview", order: 0, icon: HouseIcon } },
  component: Workbench,
})

function Workbench() {
  const t = useTranslations("workbench")
  return (
    <Page title={t("title")} headless>
      <PageBody className="mx-auto w-full max-w-5xl gap-8 md:px-6 md:py-12 xl:pt-20">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <Greeting />
          <Actions />
        </div>
        <FrequentPages />
        <div className="grid gap-4 lg:grid-cols-3">
          <TodoCard className="lg:col-span-2" />
          <AccountCard className="self-start" />
        </div>
      </PageBody>
    </Page>
  )
}

function Greeting() {
  const t = useTranslations("workbench")
  const me = useMe()
  const f = useFormat()
  const now = useNow({ updateInterval: 60_000 })
  const hour = now.getHours()
  const time = hour < 5 || hour >= 18 ? "evening" : hour < 12 ? "morning" : "afternoon"
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h2 className="text-2xl font-medium wrap-anywhere">{t(`greeting.${time}`, { name: me.name })}</h2>
      <p className="text-sm text-muted-foreground">{f.weekday(now)}</p>
    </div>
  )
}

/** The main button of every page that has one: write a post, upload a file */
function Actions() {
  const t = useTranslations()
  const can = useCan()
  const items = useNavItems().filter(({ action }) => action && can(action.permission))
  if (!items.length) return null
  return (
    <div role="group" aria-label={t("workbench.actions")} className="flex flex-wrap gap-2">
      {items.map(({ to, title, icon: Icon, action }) => (
        <Button
          key={to}
          variant="outline"
          nativeButton={false}
          render={<Link {...(action!.to ? { to: action!.to } : { to, search: { create: true } })} />}
        >
          <Icon />
          {t(`${title}.${action!.label}` as never)}
        </Button>
      ))}
    </div>
  )
}

function FrequentPages() {
  const t = useTranslations()
  const { id } = useMe()
  const pages = useNavItems().filter((item) => item.to !== "/")
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">{t("workbench.frequent")}</h3>
      {pages.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {byVisits(id, pages)
            .slice(0, FREQUENT)
            .map(({ to, title, icon: Icon }) => {
              const purpose = `${title}.purpose` as never
              return (
                <li key={to}>
                  <Link
                    to={to}
                    className="flex h-full items-center gap-3 rounded-xl bg-card p-3 text-sm ring-1 ring-foreground/10 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-4"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-foreground/5">
                      <Icon className="size-4.5" />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-medium">{t(`${title}.title`)}</span>
                      {t.has(purpose) && (
                        <span className="text-xs text-muted-foreground max-sm:hidden">{t(purpose)}</span>
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("workbench.noPages")}</p>
      )}
    </section>
  )
}

function AccountCard({ className }: { className?: string }) {
  const t = useTranslations("workbench.account")
  const me = useMe()
  const open = useSettingsDialog()
  const rows: { label: string; section: SettingsSectionKey; value?: string }[] = [
    { label: t("password"), section: "security" },
    { label: t("twoFactor"), section: "security", value: t(me.twoFactorEnabled ? "on" : "off") },
    { label: t("language"), section: "general" },
    { label: t("appearance"), section: "appearance" },
  ]
  return (
    <Card size="sm" className={className}>
      <CardHeader>
        <CardTitle>
          <h3>{t("title")}</h3>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="-mx-2 flex flex-col">
          {rows.map(({ label, section, value }) => (
            <li key={label}>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => open(section)}
              >
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {value && <span className="text-xs text-muted-foreground">{value}</span>}
                <ChevronRightIcon className="size-4 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
