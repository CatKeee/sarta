import { Skeleton } from "@app/ui/components/skeleton"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { SparklesIcon } from "lucide-react"
import { useTranslations } from "use-intl"
import { z } from "zod"
import { AiConfigPanel } from "@/components/ai/config"
import { Playground } from "@/components/ai/playground"
import { ErrorState, Page, PageBody, PageTab } from "@/components/page"
import { api } from "@/lib/api"
import { useCan } from "@/lib/session"

export const Route = createFileRoute("/_app/ai")({
  staticData: { nav: { title: "ai", group: "system", order: 10, icon: SparklesIcon, permission: "ai:read" } },
  validateSearch: z.object({ tab: z.enum(["config", "playground"]).optional().catch(undefined) }),
  component: AiPage,
})

function AiPage() {
  const t = useTranslations("ai")
  const canRun = useCan()("ai:run")
  const { tab = "config" } = Route.useSearch()
  const navigate = Route.useNavigate()
  const { data, error, refetch } = useQuery(api.admin.ai.getConfig.queryOptions())
  return (
    <Page
      title={t("title")}
      description={t("description")}
      tabs={{
        value: tab,
        onChange: (next) => void navigate({ search: { tab: next }, replace: true }),
        items: (canRun ? (["config", "playground"] as const) : (["config"] as const)).map((value) => ({
          value,
          label: t(`tabs.${value}`),
        })),
      }}
    >
      <PageTab value="config">
        <PageBody className="max-w-4xl">
          {data ? (
            <AiConfigPanel data={data} />
          ) : error ? (
            <ErrorState error={error} retry={() => void refetch()} />
          ) : (
            <Skeleton className="h-64 w-full" />
          )}
        </PageBody>
      </PageTab>
      {canRun && (
        <PageTab value="playground">
          <Playground />
        </PageTab>
      )}
    </Page>
  )
}
