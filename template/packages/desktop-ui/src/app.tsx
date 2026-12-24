import { brand } from "@app/config/brand"
import { localeNames, locales, type Locale } from "@app/i18n"
import { SimpleSelect } from "@app/ui/blocks/fields"
import { Card, CardContent, CardHeader, CardTitle } from "@app/ui/components/card"
import { cn } from "@app/ui/lib/utils"
import { AppearancePicker } from "@app/ui/theme/picker"
import { HomeIcon, SettingsIcon } from "lucide-react"
import { useState, type ReactNode } from "react"
import { useLocale, useTranslations } from "use-intl"
// #if login
import { Account } from "./account.tsx"
// #endif
import { useSetLocale } from "./i18n.tsx"
// #if updates
import { MustUpdate, Updates, useMustUpdate } from "./updates.tsx"
// #endif

/** New page: add an entry, then write its component */
const views = {
  home: { icon: HomeIcon, component: Home },
  settings: { icon: SettingsIcon, component: Settings },
} as const

export function App() {
  const t = useTranslations("desktop")
  const [view, setView] = useState<keyof typeof views>("home")
  // #if updates
  if (useMustUpdate()) return <MustUpdate />
  // #endif
  const View = views[view].component
  return (
    <div className="flex h-dvh">
      <nav className="flex w-52 shrink-0 flex-col gap-1 border-r bg-sidebar p-3 pt-4">
        <p className="mb-3 truncate px-2 font-semibold">{brand.name}</p>
        {(Object.keys(views) as (keyof typeof views)[]).map((key) => {
          const Icon = views[key].icon
          return (
            <button
              key={key}
              type="button"
              aria-current={view === key ? "page" : undefined}
              onClick={() => setView(key)}
              className={cn(
                "flex h-8 items-center gap-2 rounded-md px-2 text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                view === key && "bg-sidebar-accent font-medium",
              )}
            >
              <Icon className="size-4" />
              {t(key)}
            </button>
          )
        })}
      </nav>
      <main className="min-w-0 flex-1 overflow-y-auto">
        <View />
      </main>
    </div>
  )
}

function Home() {
  const t = useTranslations("desktop")
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 p-6 text-center">
      <h1 className="text-xl font-semibold">{t("welcome")}</h1>
      <p className="text-muted-foreground">{t("welcomeHint")}</p>
    </div>
  )
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card>
    <CardHeader>
      <CardTitle>{title}</CardTitle>
    </CardHeader>
    <CardContent className="flex flex-col gap-4">{children}</CardContent>
  </Card>
)

function Settings() {
  const t = useTranslations()
  const setLocale = useSetLocale()
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 p-8">
      <h1 className="text-xl font-semibold">{t("desktop.settings")}</h1>
      {/* #if login */}
      <Section title={t("desktop.account")}>
        <Account />
      </Section>
      {/* #endif */}
      <Section title={t("appearance.title")}>
        <div className="flex items-center justify-between gap-4 text-sm">
          {t("common.language")}
          <SimpleSelect<Locale>
            aria-label={t("common.language")}
            value={useLocale()}
            onChange={setLocale}
            options={locales.map((l) => ({ value: l, label: localeNames[l] }))}
          />
        </div>
        <AppearancePicker t={(key) => t(`appearance.${key}` as never)} />
      </Section>
      {/* #if updates */}
      <Section title={t("desktop.about")}>
        <Updates />
      </Section>
      {/* #endif */}
    </div>
  )
}
