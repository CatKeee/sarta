import type { ApiOutputs } from "@app/contract"
import { password, StaffInput } from "@app/contract/modules/staff"
import { Badge } from "@app/ui/components/badge"
import { Checkbox } from "@app/ui/components/checkbox"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@app/ui/components/field"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { ShieldUserIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { z } from "zod"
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
import { PasswordField, SwitchField, TextField } from "@app/ui/blocks/fields"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { useForm } from "@app/ui/blocks/form"
import { useFormat } from "@/lib/format"
import { useCan, useMe } from "@/lib/session"

export const Route = createFileRoute("/_app/staff")({
  staticData: {
    nav: {
      title: "staff",
      group: "people",
      order: 10,
      icon: ShieldUserIcon,
      permission: "staff:read",
      action: { label: "create", permission: "staff:create" },
    },
  },
  validateSearch: listSearch.extend({
    ...createSearch,
    /** A role's ID, or SUPER */
    role: z.string().optional().catch(undefined),
    status: z.enum(["enabled", "disabled"]).optional().catch(undefined),
    twoFactor: z.enum(["on", "off"]).optional().catch(undefined),
  }),
  component: StaffPage,
})
type Staff = ApiOutputs["admin"]["staff"]["list"]["items"][number]
/** Being a super admin isn't a role, but people look for it there */
const SUPER = "super"

function StaffPage() {
  const t = useTranslations()
  const f = useFormat()
  const can = useCan()
  const me = useMe()
  const confirm = useConfirm()
  const search = Route.useSearch()
  const { page = 1, pageSize, q, role, status, twoFactor } = search
  const navigate = Route.useNavigate()
  /** Any change of filter starts again from the first page */
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (s) => ({ ...s, ...next, page: undefined }) })
  const roles = useQuery(api.admin.roles.list.queryOptions({ enabled: can("role:read") }))
  const filters = [
    choiceFilter(
      t("staff.roles"),
      role,
      [
        { value: SUPER, label: t("staff.super") },
        ...(roles.data ?? []).map((r) => ({ value: r.id, label: r.name })),
      ],
      (v) => filter({ role: v }),
    ),
    choiceFilter(
      t("common.status"),
      status,
      (["enabled", "disabled"] as const).map((s) => ({ value: s, label: t(`common.${s}`) })),
      (v) => filter({ status: v }),
    ),
    choiceFilter(
      t("staff.twoFactor"),
      twoFactor,
      (["on", "off"] as const).map((s) => ({ value: s, label: t(`staff.${s}`) })),
      (v) => filter({ twoFactor: v }),
    ),
  ]
  const filtered = !!q || filters.some((f) => f.active)
  const [dialog, setDialog] = useState<{ type: "create" } | { type: "edit" | "password"; row: Staff }>()
  useCreateLink(() => setDialog({ type: "create" }), can("staff:create"))
  const query = useQuery(
    api.admin.staff.list.queryOptions({
      input: {
        page,
        pageSize,
        q,
        disabled: status && status === "disabled",
        twoFactorEnabled: twoFactor && twoFactor === "on",
        ...(role === SUPER ? { isSuper: true } : { roleId: role }),
      },
      placeholderData: keepPreviousData,
    }),
  )
  const update = useMutation(
    api.admin.staff.update.mutationOptions({ onSuccess: () => toast.success(t("common.saved")) }),
  )
  const remove = useMutation(
    api.admin.staff.remove.mutationOptions({ onSuccess: () => toast.success(t("common.deleted")) }),
  )
  const close = () => setDialog(undefined)
  return (
    <Page title={t("staff.title")} description={t("staff.description")}>
      <FilterBar
        actions={
          can("staff:create") && (
            <ListAction onClick={() => setDialog({ type: "create" })}>{t("staff.create")}</ListAction>
          )
        }
        query={query}
        filtered={filtered}
        onReset={() => void navigate({ search: { pageSize } })}
        search={
          <SearchInput
            value={q}
            placeholder={t("staff.searchPlaceholder")}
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
            cell: (r) => (
              <div className="flex flex-col">
                <span className="font-medium">{r.name}</span>
                <span className="text-muted-foreground">{r.email}</span>
              </div>
            ),
          },
          {
            key: "roles",
            header: t("staff.roles"),
            cell: (r) => (
              <div className="flex flex-wrap gap-1">
                {r.isSuper ? (
                  <Badge>{t("staff.super")}</Badge>
                ) : r.roles.length ? (
                  r.roles.map((x) => (
                    <Badge key={x.id} variant="secondary">
                      {x.name}
                    </Badge>
                  ))
                ) : (
                  <span className="text-muted-foreground">{t("staff.noRoles")}</span>
                )}
              </div>
            ),
          },
          {
            key: "2fa",
            header: t("staff.twoFactor"),
            cell: (r) =>
              r.twoFactorEnabled ? (
                t("staff.on")
              ) : (
                <span className="text-muted-foreground">{t("staff.off")}</span>
              ),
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
          { key: "createdAt", header: t("common.createdAt"), cell: (r) => f.date(r.createdAt) },
          {
            key: "actions",
            className: "w-12 text-right",
            cell: (r) => {
              // Only super admins can change super admins; your own details are in personal settings
              const editable = can("staff:update") && (!r.isSuper || me.isSuper)
              const other = r.id !== me.id
              return (
                <RowMenu
                  actions={[
                    {
                      label: t("common.edit"),
                      hidden: !editable,
                      onClick: () => setDialog({ type: "edit", row: r }),
                    },
                    {
                      label: t("staff.resetPassword"),
                      hidden: !editable || !other,
                      onClick: () => setDialog({ type: "password", row: r }),
                    },
                    {
                      label: t("common.enable"),
                      hidden: !editable || !other || !r.disabled,
                      onClick: () => update.mutate({ id: r.id, disabled: false }),
                    },
                    {
                      label: t("common.disable"),
                      hidden: !editable || !other || r.disabled,
                      destructive: true,
                      onClick: () =>
                        confirm({
                          title: t("staff.disableConfirm", { name: r.name }),
                          description: t("staff.disableHint"),
                          confirmText: t("common.disable"),
                          action: () => update.mutateAsync({ id: r.id, disabled: true }),
                        }),
                    },
                    {
                      label: t("common.delete"),
                      hidden: !can("staff:delete") || !other || (r.isSuper && !me.isSuper),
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
              )
            },
          },
        ]}
      />
      {dialog?.type === "create" && <StaffForm onClose={close} />}
      {dialog?.type === "edit" && <StaffForm row={dialog.row} onClose={close} />}
      {dialog?.type === "password" && <PasswordForm row={dialog.row} onClose={close} />}
    </Page>
  )
}

const CreateSchema = StaffInput.extend({ password })
const EditSchema = StaffInput.extend({ password: z.string() })

function StaffForm({ row, onClose }: { row?: Staff; onClose: () => void }) {
  const t = useTranslations()
  const can = useCan()
  const roles = useQuery(api.admin.roles.list.queryOptions({ enabled: can("role:read") }))
  const form = useForm(row ? EditSchema : CreateSchema, {
    name: row?.name ?? "",
    email: row?.email ?? "",
    roleIds: row?.roles.map((r) => r.id) ?? [],
    password: "",
  })
  const { values, errors, set } = form
  const options = {
    onSuccess: () => {
      toast.success(t("common.saved"))
      onClose()
    },
  }
  const create = useMutation(api.admin.staff.create.mutationOptions(options))
  const update = useMutation(api.admin.staff.update.mutationOptions(options))
  return (
    <FormDialog
      title={t(row ? "staff.edit" : "staff.create")}
      onClose={onClose}
      pending={create.isPending || update.isPending}
      onSubmit={form.submit(({ password: secret, ...v }) =>
        row ? update.mutate({ id: row.id, ...v }) : create.mutate({ ...v, password: secret }),
      )}
    >
      <TextField
        label={t("common.name")}
        value={values.name}
        error={errors.name}
        onChange={(v) => set("name", v)}
      />
      <TextField
        label={t("common.email")}
        type="email"
        autoComplete="off"
        value={values.email}
        error={errors.email}
        onChange={(v) => set("email", v)}
      />
      {!row && (
        <PasswordField
          label={t("common.password")}
          autoComplete="new-password"
          value={values.password}
          error={errors.password}
          onChange={(v) => set("password", v)}
        />
      )}
      {!row?.isSuper && !!roles.data?.length && (
        <FieldSet>
          <FieldLegend variant="label">{t("staff.roles")}</FieldLegend>
          {roles.data.map((role) => (
            <Field key={role.id} orientation="horizontal">
              <Checkbox
                id={role.id}
                checked={values.roleIds.includes(role.id)}
                onCheckedChange={(on) =>
                  set(
                    "roleIds",
                    on ? [...values.roleIds, role.id] : values.roleIds.filter((x) => x !== role.id),
                  )
                }
              />
              <FieldLabel htmlFor={role.id}>{role.name}</FieldLabel>
            </Field>
          ))}
        </FieldSet>
      )}
    </FormDialog>
  )
}

const PasswordSchema = z.object({ password, resetTwoFactor: z.boolean() })
function PasswordForm({ row, onClose }: { row: Staff; onClose: () => void }) {
  const t = useTranslations("staff")
  const form = useForm(PasswordSchema, { password: "", resetTwoFactor: false })
  const reset = useMutation(
    api.admin.staff.resetPassword.mutationOptions({
      onSuccess: () => {
        toast.success(t("passwordReset"))
        onClose()
      },
    }),
  )
  return (
    <FormDialog
      title={`${t("resetPassword")} · ${row.name}`}
      description={t("resetHint")}
      onClose={onClose}
      pending={reset.isPending}
      submitText={t("resetPassword")}
      onSubmit={form.submit((v) => reset.mutate({ id: row.id, ...v }))}
    >
      <PasswordField
        label={t("newPassword")}
        autoComplete="new-password"
        value={form.values.password}
        error={form.errors.password}
        onChange={(v) => form.set("password", v)}
      />
      {row.twoFactorEnabled && (
        <SwitchField
          label={t("resetTwoFactor")}
          checked={form.values.resetTwoFactor}
          onChange={(v) => form.set("resetTwoFactor", v)}
        />
      )}
    </FormDialog>
  )
}
