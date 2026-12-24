import { Job } from "@app/contract/modules/system"
import { Badge } from "@app/ui/components/badge"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { ListChecksIcon } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { DataTable, FilterBar, listSearch } from "@/components/data-table"
import { SimpleSelect } from "@app/ui/blocks/fields"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { useCan } from "@/lib/session"

const Status = Job.shape.status
export const Route = createFileRoute("/_app/jobs")({
  staticData: {
    nav: { title: "jobs", group: "system", order: 30, icon: ListChecksIcon, permission: "job:read" },
  },
  validateSearch: listSearch.extend({ status: Status.optional().catch(undefined) }),
  component: JobsPage,
})

function JobsPage() {
  const t = useTranslations()
  const f = useFormat()
  const can = useCan()
  const search = Route.useSearch()
  const { page = 1, pageSize, status } = search
  const navigate = Route.useNavigate()
  const filtered = !!status
  /** Any change of filter starts again from the first page */
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (s) => ({ ...s, ...next, page: undefined }) })
  const query = useQuery(
    api.admin.system.jobs.queryOptions({
      input: { page, pageSize, status },
      placeholderData: keepPreviousData,
      refetchInterval: 5000,
    }),
  )
  const retry = useMutation(
    api.admin.system.retryJob.mutationOptions({ onSuccess: () => toast.success(t("jobs.requeued")) }),
  )
  return (
    <Page title={t("jobs.title")} description={t("jobs.description")}>
      <FilterBar
        query={query}
        filtered={filtered}
        onReset={() => void navigate({ search: { pageSize } })}
        filters={[
          {
            label: t("common.status"),
            active: !!status,
            control: (
              <SimpleSelect
                aria-label={t("common.status")}
                value={status ?? "all"}
                onChange={(v) => filter({ status: v === "all" ? undefined : v })}
                options={[
                  { value: "all" as const, label: `${t("common.status")}: ${t("common.all")}` },
                  ...Status.options.map((s) => ({ value: s, label: t(`jobs.status.${s}`) })),
                ]}
              />
            ),
          },
        ]}
      />
      <DataTable
        query={query}
        paging={{ page, pageSize, onChange: (next) => void navigate({ search: (s) => ({ ...s, ...next }) }) }}
        filtered={filtered}
        columns={[
          { key: "name", header: t("jobs.job"), cell: (r) => <code className="text-xs">{r.name}</code> },
          {
            key: "status",
            header: t("common.status"),
            cell: (r) => (
              <Badge
                variant={
                  r.status === "failed" ? "destructive" : r.status === "done" ? "outline" : "secondary"
                }
              >
                {t(`jobs.status.${r.status}`)}
              </Badge>
            ),
          },
          { key: "attempts", header: t("jobs.attempts"), cell: (r) => `${r.attempts} / ${r.maxAttempts}` },
          { key: "runAt", header: t("jobs.runAt"), cell: (r) => f.dateTime(r.runAt) },
          {
            key: "error",
            header: t("jobs.error"),
            cell: (r) => (
              <span
                className="block max-w-xs truncate text-muted-foreground"
                title={r.lastError ?? undefined}
              >
                {r.lastError ?? "—"}
              </span>
            ),
          },
          {
            key: "actions",
            className: "w-12 text-right",
            cell: (r) => (
              <RowMenu
                actions={[
                  {
                    label: t("common.retry"),
                    hidden: r.status !== "failed" || !can("job:retry"),
                    onClick: () => retry.mutate({ id: r.id }),
                  },
                ]}
              />
            ),
          },
        ]}
      />
    </Page>
  )
}
