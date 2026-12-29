import { createFileRoute } from "@tanstack/react-router"
import { HouseIcon } from "lucide-react"
import { useTranslations } from "use-intl"
import { Page, PageBody } from "@/components/page"
import { AnnouncementsCard } from "@/components/workbench/announcements"
import { Greeting } from "@/components/workbench/greeting"
import { NewsCard } from "@/components/workbench/news"
import { ScheduleCard } from "@/components/workbench/schedule"
import { ShortcutsCard } from "@/components/workbench/shortcuts"
import { TodayStats } from "@/components/workbench/today"
import { TodoCard } from "@/components/workbench/todos"

/**
 * Where everyone lands after signing in, whatever their role. Their own things are always there; today's figures, news
 * and shortcuts depend on what they may open, and are left out completely otherwise. Totals belong on the dashboard.
 */
export const Route = createFileRoute("/_app/")({
  staticData: { nav: { title: "workbench", group: "overview", order: 0, icon: HouseIcon } },
  component: Workbench,
})

function Workbench() {
  const t = useTranslations("workbench")
  return (
    <Page title={t("title")} headless>
      <PageBody className="mx-auto w-full max-w-5xl gap-4 md:py-10 xl:py-16">
        <Greeting />
        <TodayStats />
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
            <ShortcutsCard />
            <NewsCard />
            <AnnouncementsCard />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <TodoCard />
            <ScheduleCard />
          </div>
        </div>
      </PageBody>
    </Page>
  )
}
