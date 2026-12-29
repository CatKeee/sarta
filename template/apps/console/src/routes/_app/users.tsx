import { Badge } from "@app/ui/components/badge"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { UsersIcon } from "lucide-react"
import { toast } from "sonner"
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
import { useConfirm } from "@/components/dialogs"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { useCan } from "@/lib/session"
import { z } from "zod"

export const Route = createFileRoute("/_app/users")({
  staticData: {
    nav: { title: "users", group: "people", order: 0, icon: UsersIcon, permission: "user:read" },
  },
  validateSearch: listSearch.extend({
    ...periodSearch,
    status: z.enum(["enabled", "disabled"]).optional().catch(undefined),
    email: z.enum(["verified", "unverified"]).optional().catch(undefined),
  }),
  component: UsersPage,
})

function UsersPage() {
  const t = useTranslations()
  const f = useFormat()
  const can = useCan()
  const confirm = useConfirm()
  const search = Route.useSearch()
  const { page = 1, pageSize, q, status, email } = search
  const navigate = Route.useNavigate()
  /** Any change of filter starts again from the first page */
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (s) => ({ ...s, ...next, page: undefined }) })
  const filters = [
    choiceFilter(
      t("common.status"),
      status,
      (["enabled", "disabled"] as const).map((s) => ({ value: s, label: t(`common.${s}`) })),
      (v) => filter({ status: v }),
    ),
    choiceFilter(
      t("common.email"),
      email,
      (["verified", "unverified"] as const).map((s) => ({ value: s, label: t(`users.${s}`) })),
      (v) => filter({ email: v }),
    ),
    periodFilter(t("users.joinedAt"), search, filter),
  ]
  const filtered = !!q || filters.some((f) => f.active)
  const query = useQuery(
    api.admin.users.list.queryOptions({
      input: {
        page,
        pageSize,
        q,
        disabled: status && status === "disabled",
        emailVerified: email && email === "verified",
        ...periodInput(search),
      },
      placeholderData: keepPreviousData,
    }),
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
            onChange={(v) => filter({ q: v })}
          />
        }
        filters={filters}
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
          { key: "createdAt", header: t("users.joinedAt"), cell: (r) => f.dateTime(r.createdAt) },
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
