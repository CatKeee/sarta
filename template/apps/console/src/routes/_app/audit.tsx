import { permissionGroups, type ApiOutputs } from "@app/contract"
import { Button } from "@app/ui/components/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@app/ui/components/dialog"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { ScrollTextIcon } from "lucide-react"
import { useState } from "react"
import { useTranslations } from "use-intl"
import {
  choiceFilter,
  DataTable,
  FilterBar,
  listSearch,
  periodFilter,
  periodInput,
  periodSearch,
  SearchInput,
} from "@/components/data-table"
import { Page } from "@/components/page"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { z } from "zod"

export const Route = createFileRoute("/_app/audit")({
  staticData: {
    nav: { title: "audit", group: "system", order: 20, icon: ScrollTextIcon, permission: "audit:read" },
  },
  validateSearch: listSearch.extend({
    ...periodSearch,
    staffId: z.string().optional().catch(undefined),
    module: z.string().optional().catch(undefined),
  }),
  component: AuditPage,
})
type Log = ApiOutputs["admin"]["audit"]["list"]["items"][number]

function AuditPage() {
  const all = useTranslations()
  const t = useTranslations("audit")
  const f = useFormat()
  const search = Route.useSearch()
  const { page = 1, pageSize, q, staffId, module } = search
  const navigate = Route.useNavigate()
  /** Any change of filter starts again from the first page */
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (s) => ({ ...s, ...next, page: undefined }) })
  const people = useQuery(api.admin.audit.people.queryOptions())
  const filters = [
    choiceFilter(
      t("who"),
      staffId,
      (people.data ?? []).map((p) => ({ value: p.id, label: p.name })),
      (v) => filter({ staffId: v }),
    ),
    choiceFilter(
      t("module"),
      module,
      // Actions start with the module's name. Reading isn't logged, so the log itself never appears in it
      Object.keys(permissionGroups).flatMap((m) =>
        m !== "audit" && all.has(`${m}.title` as never)
          ? [{ value: m, label: all(`${m}.title` as never) as string }]
          : [],
      ),
      (v) => filter({ module: v }),
    ),
    periodFilter(t("period"), search, filter),
  ]
  const filtered = !!q || filters.some((f) => f.active)
  const [open, setOpen] = useState<Log>()
  const query = useQuery(
    api.admin.audit.list.queryOptions({
      input: { page, pageSize, q, staffId, module, ...periodInput(search) },
      placeholderData: keepPreviousData,
    }),
  )
  return (
    <Page title={t("title")} description={t("description")}>
      <FilterBar
        query={query}
        filtered={filtered}
        onReset={() => void navigate({ search: { pageSize } })}
        search={
          <SearchInput value={q} placeholder={t("searchPlaceholder")} onChange={(v) => filter({ q: v })} />
        }
        filters={filters}
      />
      <DataTable
        query={query}
        paging={{ page, pageSize, onChange: (next) => void navigate({ search: (s) => ({ ...s, ...next }) }) }}
        filtered={filtered}
        columns={[
          { key: "time", header: t("time"), cell: (r) => f.dateTime(r.createdAt) },
          { key: "who", header: t("who"), cell: (r) => r.staffName },
          { key: "action", header: t("action"), cell: (r) => <code className="text-xs">{r.action}</code> },
          {
            key: "target",
            header: t("target"),
            cell: (r) => <span className="block max-w-48 truncate">{r.target ?? "—"}</span>,
          },
          { key: "ip", header: "IP", cell: (r) => r.ip ?? "—" },
          {
            key: "actions",
            header: "", // "Action" is already the name of another column
            className: "w-16 text-right",
            cell: (r) => (
              <Button variant="ghost" size="sm" onClick={() => setOpen(r)}>
                {t("detail")}
              </Button>
            ),
          },
        ]}
      />
      <Dialog open={!!open} onOpenChange={(next) => !next && setOpen(undefined)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{open?.action}</DialogTitle>
          </DialogHeader>
          <pre className="max-h-[60dvh] overflow-auto rounded-md bg-muted p-3 text-xs">
            {JSON.stringify(open?.detail, null, 2)}
          </pre>
          <p className="text-xs break-all text-muted-foreground">
            {t("requestId")} {open?.requestId}
          </p>
        </DialogContent>
      </Dialog>
    </Page>
  )
}
