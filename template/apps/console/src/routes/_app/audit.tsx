import type { ApiOutputs } from "@app/contract"
import { DateRangePicker } from "@app/ui/blocks/date-picker"
import { Button } from "@app/ui/components/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@app/ui/components/dialog"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { ScrollTextIcon } from "lucide-react"
import { useState } from "react"
import { useTranslations } from "use-intl"
import { DataTable, FilterBar, listSearch, SearchInput } from "@/components/data-table"
import { Page } from "@/components/page"
import { api } from "@/lib/api"
import { endOfDay, startOfDay, toDay, useFormat } from "@/lib/format"
import { z } from "zod"

export const Route = createFileRoute("/_app/audit")({
  staticData: {
    nav: { title: "audit", group: "system", order: 20, icon: ScrollTextIcon, permission: "audit:read" },
  },
  validateSearch: listSearch.extend({
    from: z.iso.date().optional().catch(undefined),
    to: z.iso.date().optional().catch(undefined),
  }),
  component: AuditPage,
})
type Log = ApiOutputs["admin"]["audit"]["list"]["items"][number]

function AuditPage() {
  const t = useTranslations("audit")
  const f = useFormat()
  const search = Route.useSearch()
  const { page = 1, pageSize, q, from, to } = search
  const navigate = Route.useNavigate()
  const range = from && to ? { from: startOfDay(from), to: endOfDay(to) } : undefined
  const filtered = !!q || !!range
  /** Any change of filter starts again from the first page */
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (s) => ({ ...s, ...next, page: undefined }) })
  const [open, setOpen] = useState<Log>()
  const query = useQuery(
    api.admin.audit.list.queryOptions({
      input: { page, pageSize, q, ...range },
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
        filters={[
          {
            label: t("period"),
            active: !!range,
            control: (
              <DateRangePicker
                aria-label={t("period")}
                placeholder={t("period")}
                only="past"
                value={range}
                onChange={(r) => filter({ from: r && toDay(r.from), to: r && toDay(r.to) })}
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
