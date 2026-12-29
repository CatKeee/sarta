import type { ApiOutputs } from "@app/contract"
import { AnnouncementInput } from "@app/contract/modules/announcements"
import { SwitchField, TextareaField, TextField } from "@app/ui/blocks/fields"
import { useForm } from "@app/ui/blocks/form"
import { Badge } from "@app/ui/components/badge"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { MegaphoneIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { z } from "zod"
import {
  choiceFilter,
  DataTable,
  FilterBar,
  ListAction,
  listSearch,
  periodFilter,
  periodInput,
  periodSearch,
  SearchInput,
} from "@/components/data-table"
import { FormDialog, useConfirm } from "@/components/dialogs"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { useCan } from "@/lib/session"

export const Route = createFileRoute("/_app/announcements")({
  staticData: {
    nav: {
      title: "announcements",
      group: "content",
      order: 40,
      icon: MegaphoneIcon,
      permission: "announcement:read",
    },
  },
  validateSearch: listSearch.extend({
    ...periodSearch,
    pinned: z.enum(["pinned", "notPinned"]).optional().catch(undefined),
  }),
  component: AnnouncementsPage,
})
type Announcement = ApiOutputs["admin"]["announcements"]["list"]["items"][number]

function AnnouncementsPage() {
  const t = useTranslations()
  const f = useFormat()
  const can = useCan()
  const confirm = useConfirm()
  const search = Route.useSearch()
  const { page = 1, pageSize, q, pinned } = search
  const navigate = Route.useNavigate()
  /** Any change of filter starts again from the first page */
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (s) => ({ ...s, ...next, page: undefined }) })
  const filters = [
    choiceFilter(
      t("announcements.pin"),
      pinned,
      (["pinned", "notPinned"] as const).map((v) => ({ value: v, label: t(`announcements.${v}`) })),
      (v) => filter({ pinned: v }),
    ),
    periodFilter(t("announcements.fields.publishedAt"), search, filter),
  ]
  const filtered = !!q || filters.some((x) => x.active)
  const [editing, setEditing] = useState<Announcement | "new">()
  const query = useQuery(
    api.admin.announcements.list.queryOptions({
      input: { page, pageSize, q, pinned: pinned && pinned === "pinned", ...periodInput(search) },
      placeholderData: keepPreviousData,
    }),
  )
  const remove = useMutation(
    api.admin.announcements.remove.mutationOptions({ onSuccess: () => toast.success(t("common.deleted")) }),
  )
  return (
    <Page title={t("announcements.title")} description={t("announcements.description")}>
      <FilterBar
        query={query}
        filtered={filtered}
        onReset={() => void navigate({ search: { pageSize } })}
        actions={
          can("announcement:create") && (
            <ListAction onClick={() => setEditing("new")}>{t("announcements.create")}</ListAction>
          )
        }
        search={
          <SearchInput
            value={q}
            placeholder={t("announcements.searchPlaceholder")}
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
            key: "title",
            header: t("announcements.fields.title"),
            cell: (r) => (
              <div className="flex max-w-md items-center gap-2">
                <span className="truncate font-medium">{r.title}</span>
                {r.pinned && <Badge variant="secondary">{t("announcements.pinned")}</Badge>}
              </div>
            ),
          },
          { key: "author", header: t("announcements.fields.author"), cell: (r) => r.author },
          {
            key: "createdAt",
            header: t("announcements.fields.publishedAt"),
            cell: (r) => f.dateTime(r.createdAt),
          },
          { key: "updatedAt", header: t("common.updatedAt"), cell: (r) => f.dateTime(r.updatedAt) },
          {
            key: "actions",
            className: "w-12 text-right",
            cell: (r) => (
              <RowMenu
                actions={[
                  {
                    label: t("common.edit"),
                    hidden: !can("announcement:update"),
                    onClick: () => setEditing(r),
                  },
                  {
                    label: t("common.delete"),
                    hidden: !can("announcement:delete"),
                    destructive: true,
                    onClick: () =>
                      confirm({
                        title: t("common.confirmDelete", { name: r.title }),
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
        <Editor row={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
    </Page>
  )
}

function Editor({ row, onClose }: { row?: Announcement; onClose: () => void }) {
  const t = useTranslations("announcements")
  const saved = useTranslations("common")("saved")
  const form = useForm(AnnouncementInput, {
    title: row?.title ?? "",
    content: row?.content ?? "",
    pinned: row?.pinned ?? false,
  })
  const { values, errors, set } = form
  const onSuccess = () => {
    toast.success(saved)
    onClose()
  }
  const create = useMutation(api.admin.announcements.create.mutationOptions({ onSuccess }))
  const update = useMutation(api.admin.announcements.update.mutationOptions({ onSuccess }))
  return (
    <FormDialog
      title={t(row ? "edit" : "create")}
      submitText={row ? undefined : t("create")}
      pending={create.isPending || update.isPending}
      onClose={onClose}
      onSubmit={form.submit((v) => (row ? update.mutate({ id: row.id, ...v }) : create.mutate(v)))}
    >
      <TextField
        label={t("fields.title")}
        value={values.title}
        error={errors.title}
        onChange={(v) => set("title", v)}
      />
      <TextareaField
        label={t("fields.content")}
        className="min-h-32"
        value={values.content ?? ""}
        error={errors.content}
        onChange={(v) => set("content", v)}
      />
      <SwitchField
        label={t("pin")}
        hint={t("pinHint")}
        checked={values.pinned ?? false}
        onChange={(v) => set("pinned", v)}
      />
    </FormDialog>
  )
}
