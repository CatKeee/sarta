import { Card, CardContent, CardHeader, CardTitle } from "@app/ui/components/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@app/ui/components/chart"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@app/ui/components/empty"
import { Skeleton } from "@app/ui/components/skeleton"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { LayoutDashboardIcon } from "lucide-react"
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts"
import { useTranslations } from "use-intl"
import { ErrorState, Page, PageBody } from "@/components/page"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"

export const Route = createFileRoute("/_app/dashboard")({
  staticData: {
    nav: {
      title: "dashboard",
      group: "overview",
      order: 10,
      icon: LayoutDashboardIcon,
      permission: "dashboard:read",
    },
  },
  component: Dashboard,
})

function Dashboard() {
  const t = useTranslations("dashboard")
  const f = useFormat()
  const { data, error, refetch } = useQuery(api.admin.system.dashboard.queryOptions())
  return (
    <Page title={t("title")}>
      <PageBody>
        {error && !data ? (
          <ErrorState error={error} retry={() => void refetch()} />
        ) : !data ? (
          <Skeleton className="h-80 w-full" />
        ) : !data.stats.length && !data.activity ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t("empty")}</EmptyTitle>
              <EmptyDescription>{t("emptyHint")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            {data.stats.length > 0 && (
              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
                {data.stats.map(({ key, value }) => (
                  <div key={key} className="flex flex-col gap-1 bg-card p-4">
                    <dt className="text-sm text-muted-foreground">{t(`stats.${key}` as never)}</dt>
                    <dd className="text-2xl font-semibold tabular-nums">{f.number(value)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {data.activity && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("activity")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ChartContainer
                    className="h-56 w-full"
                    config={{ count: { label: t("operations"), color: "var(--chart-1)" } }}
                  >
                    <BarChart data={data.activity} accessibilityLayer>
                      <CartesianGrid vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(d: string) => d.slice(5)}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="count" fill="var(--color-count)" radius={3} maxBarSize={32} />
                    </BarChart>
                  </ChartContainer>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </PageBody>
    </Page>
  )
}
