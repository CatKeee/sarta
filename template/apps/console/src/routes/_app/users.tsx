import { Badge } from "@app/ui/components/badge"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { UsersIcon } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { DataTable, FilterBar, listSearch, SearchInput } from "@/components/data-table"
import { useConfirm } from "@/components/dialogs"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { useCan } from "@/lib/session"

export const Route = createFileRoute("/_app/users")({
  staticData: {
    nav: { title: "users", group: "people", order: 0, icon: UsersIcon, permission: "user:read" },
  },
  validateSearch: listSearch,
  component: UsersPage,
})

function UsersPage() {
  const t = useTranslations()
  const f = useFormat()
  const can = useCan()
  const confirm = useConfirm()
  const { page = 1, pageSize, q } = Route.useSearch()
  const navigate = Route.useNavigate()
  const filtered = !!q
  const query = useQuery(
    api.admin.users.list.queryOptions({ input: { page, pageSize, q }, placeholderData: keepPreviousData }),
  )
  const setDisabled = useMutation(
    api.admin.users.setDisabled.mutationOptions({ onSuccess: () => toast.success(t("common.saved")) }),
  )
  return (
    <Page title={t("users.title")} description={t("users.description")}>
      <FilterBar
        query={query}
        filtered={filtered}
        onReset={() => void navigate({ search: { pageSize } })}
        search={
          <SearchInput
            value={q}
            placeholder={t("users.searchPlaceholder")}
            onChange={(v) => void navigate({ search: { pageSize, q: v } })}
          />
        }
      />
      <DataTable
        query={query}
        paging={{ page, pageSize, onChange: (next) => void navigate({ search: (s) => ({ ...s, ...next }) }) }}
        filtered={filtered}
        columns={[
          {
            key: "name",
            header: t("common.name"),
            cell: (r) => <span className="font-medium">{r.name}</span>,
          },
          { key: "email", header: t("common.email"), cell: (r) => r.email },
          {
            key: "verified",
            header: t("users.verified"),
            cell: (r) => t(r.emailVerified ? "users.verified" : "users.unverified"),
          },
          {
            key: "status",
            header: t("common.status"),
            cell: (r) => (
              <Badge variant={r.disabled ? "destructive" : "outline"}>
                {t(r.disabled ? "common.disabled" : "common.enabled")}
              </Badge>
            ),
          },
          { key: "createdAt", header: t("common.createdAt"), cell: (r) => f.dateTime(r.createdAt) },
          {
            key: "actions",
            className: "w-12 text-right",
            cell: (r) => (
              <RowMenu
                actions={[
                  {
                    label: t("common.enable"),
                    hidden: !can("user:update") || !r.disabled,
                    onClick: () => setDisabled.mutate({ id: r.id, disabled: false }),
                  },
                  {
                    label: t("common.disable"),
                    hidden: !can("user:update") || r.disabled,
                    destructive: true,
                    onClick: () =>
                      confirm({
                        title: t("users.disableConfirm", { name: r.name }),
                        description: t("users.disableHint"),
                        confirmText: t("common.disable"),
                        action: () => setDisabled.mutateAsync({ id: r.id, disabled: true }),
                      }),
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
