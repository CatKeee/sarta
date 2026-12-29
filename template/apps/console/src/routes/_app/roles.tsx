import { permissionGroups, type ApiOutputs } from "@app/contract"
import { RoleInput } from "@app/contract/modules/roles"
import { Checkbox } from "@app/ui/components/checkbox"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@app/ui/components/field"
import { useMutation, useQuery, type UseQueryResult } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { KeyRoundIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import {
  choiceFilter,
  createSearch,
  DataTable,
  FilterBar,
  ListAction,
  listSearch,
  SearchInput,
  useCreateLink,
} from "@/components/data-table"
import { FormDialog, useConfirm } from "@/components/dialogs"
import { TextField } from "@app/ui/blocks/fields"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { useForm } from "@app/ui/blocks/form"
import { useCan, useMe } from "@/lib/session"
import { z } from "zod"

export const Route = createFileRoute("/_app/roles")({
  staticData: {
    nav: {
      title: "roles",
      group: "people",
      order: 20,
      icon: KeyRoundIcon,
      permission: "role:read",
      action: { label: "create", permission: "role:create" },
    },
  },
  validateSearch: listSearch
    .pick({ q: true })
    .extend({ ...createSearch, members: z.enum(["some", "none"]).optional().catch(undefined) }),
  component: RolesPage,
})
type Role = ApiOutputs["admin"]["roles"]["list"][number]

function RolesPage() {
  const t = useTranslations()
  const can = useCan()
  const confirm = useConfirm()
  const [editing, setEditing] = useState<Role | "new">()
  useCreateLink(() => setEditing("new"), can("role:create"))
  const { q, members } = Route.useSearch()
  const navigate = Route.useNavigate()
  const filters = [
    choiceFilter(
      t("staff.title"),
      members,
      (["some", "none"] as const).map((v) => ({ value: v, label: t(`roles.assigned.${v}`) })),
      (v) => void navigate({ search: (s) => ({ ...s, members: v }) }),
    ),
  ]
  const filtered = !!q || filters.some((f) => f.active)
  const query = useQuery(
    api.admin.roles.list.queryOptions({
      // The list has no pages, so it can be filtered here
      select: (all) => {
        const items = all.filter(
          (r) =>
            (!q || `${r.name} ${r.description}`.toLowerCase().includes(q.toLowerCase())) &&
            (!members || (members === "some") === r.staffCount > 0),
        )
        return { items, total: items.length }
      },
    }),
  ) as UseQueryResult<{ items: Role[]; total: number }>
  const remove = useMutation(
    api.admin.roles.remove.mutationOptions({ onSuccess: () => toast.success(t("common.deleted")) }),
  )
  return (
    <Page title={t("roles.title")} description={t("roles.description")}>
      <FilterBar
        actions={
          can("role:create") && <ListAction onClick={() => setEditing("new")}>{t("roles.create")}</ListAction>
        }
        query={query}
        filtered={filtered}
        onReset={() => void navigate({ search: {} })}
        search={
          <SearchInput
            value={q}
            placeholder={t("roles.searchPlaceholder")}
            onChange={(v) => void navigate({ search: (s) => ({ ...s, q: v }) })}
          />
        }
        filters={filters}
      />
      <DataTable
        query={query}
        filtered={filtered}
        columns={[
          {
            key: "name",
            header: t("common.name"),
            cell: (r) => <span className="font-medium">{r.name}</span>,
          },
          {
            key: "description",
            header: t("common.description"),
            cell: (r) => <span className="text-muted-foreground">{r.description || "—"}</span>,
          },
          { key: "permissions", header: t("roles.permissions"), cell: (r) => r.permissions.length },
          {
            key: "members",
            header: t("staff.title"),
            cell: (r) => t("roles.members", { count: r.staffCount }),
          },
          {
            key: "actions",
            className: "w-12 text-right",
            cell: (r) => (
              <RowMenu
                actions={[
                  { label: t("common.edit"), hidden: !can("role:update"), onClick: () => setEditing(r) },
                  {
                    label: t("common.delete"),
                    hidden: !can("role:delete"),
                    destructive: true,
                    onClick: () =>
                      confirm({
                        title: t("common.confirmDelete", { name: r.name }),
                        description: t("common.irreversible"),
                        action: () => remove.mutateAsync({ id: r.id }),
                      }),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {editing && (
        <RoleForm row={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
    </Page>
  )
}

function RoleForm({ row, onClose }: { row?: Role; onClose: () => void }) {
  const t = useTranslations()
  const me = useMe()
  const form = useForm(RoleInput, {
    name: row?.name ?? "",
    description: row?.description ?? "",
    permissions: row?.permissions ?? [],
  })
  const { values, errors, set } = form
  const options = {
    onSuccess: () => {
      toast.success(t("common.saved"))
      onClose()
    },
  }
  const create = useMutation(api.admin.roles.create.mutationOptions(options))
  const update = useMutation(api.admin.roles.update.mutationOptions(options))
  // Permission codes are resource:action, shown grouped by resource
  const groups = Map.groupBy(Object.values(permissionGroups).flat() as string[], (p) => p.split(":")[0]!)
  return (
    <FormDialog
      wide
      title={t(row ? "roles.edit" : "roles.create")}
      onClose={onClose}
      pending={create.isPending || update.isPending}
      onSubmit={form.submit((v) => (row ? update.mutate({ id: row.id, ...v }) : create.mutate(v)))}
    >
      <TextField
        label={t("common.name")}
        value={values.name}
        error={errors.name}
        onChange={(v) => set("name", v)}
      />
      <TextField
        label={t("common.description")}
        value={values.description ?? ""}
        error={errors.description}
        onChange={(v) => set("description", v)}
      />
      <FieldSet>
        <FieldLegend variant="label">
          {t("roles.permissions")} · {t("roles.selected", { count: values.permissions.length })}
        </FieldLegend>
        <div className="divide-y rounded-lg border">
          {[...groups].map(([resource, codes]) => (
            <div key={resource} className="grid gap-2 p-3 sm:grid-cols-[8rem_1fr]">
              <span className="text-sm font-medium">{t(`permissions.resources.${resource}` as never)}</span>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {codes.map((code) => (
                  <Field key={code} orientation="horizontal" className="w-auto">
                    <Checkbox
                      id={code}
                      disabled={!me.permissions.includes(code)}
                      checked={values.permissions.includes(code)}
                      onCheckedChange={(on) =>
                        set(
                          "permissions",
                          on ? [...values.permissions, code] : values.permissions.filter((p) => p !== code),
                        )
                      }
                    />
                    <FieldLabel htmlFor={code} className="font-normal">
                      {t(`permissions.actions.${code.split(":")[1]}` as never)}
                    </FieldLabel>
                  </Field>
                ))}
              </div>
            </div>
          ))}
        </div>
      </FieldSet>
    </FormDialog>
  )
}
