import { PostStatus } from "@app/contract/modules/posts"
import { localeNames, locales, type Locale } from "@app/i18n"
import { Badge } from "@app/ui/components/badge"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import { NewspaperIcon } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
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
import { useConfirm } from "@/components/dialogs"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { useCan } from "@/lib/session"
import { z } from "zod"

export const Route = createFileRoute("/_app/posts/")({
  staticData: {
    nav: {
      title: "posts",
      group: "content",
      order: 10,
      icon: NewspaperIcon,
      permission: "post:read",
      action: { label: "create", permission: "post:create", to: "/posts/new" },
    },
  },
  validateSearch: listSearch.extend({
    ...periodSearch,
    status: PostStatus.optional().catch(undefined),
    category: z.string().optional().catch(undefined),
    locale: z.enum(locales).optional().catch(undefined),
  }),
  component: PostsPage,
})

function PostsPage() {
  const t = useTranslations()
  const f = useFormat()
  const can = useCan()
  const confirm = useConfirm()
  const search = Route.useSearch()
  const { page = 1, pageSize, q, status, category, locale } = search
  const navigate = Route.useNavigate()
  /** Any change of filter starts again from the first page */
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (s) => ({ ...s, ...next, page: undefined }) })
  const categories = useQuery(api.admin.posts.categories.queryOptions({ input: { locale } }))
  const filters = [
    choiceFilter(
      t("common.status"),
      status,
      PostStatus.options.map((s) => ({ value: s, label: t(`posts.status.${s}`) })),
      (v) => filter({ status: v }),
    ),
    choiceFilter(
      t("posts.fields.category"),
      category,
      (categories.data ?? []).map(({ name }) => ({ value: name, label: name })),
      (v) => filter({ category: v }),
    ),
    choiceFilter(
      t("posts.fields.locale"),
      locale,
      locales.map((l) => ({ value: l, label: localeNames[l] })),
      // Categories differ between languages
      (v) => filter({ locale: v, category: undefined }),
    ),
    // Scheduled posts have a time in the future
    periodFilter(t("posts.fields.publishedAt"), search, filter, true),
  ]
  const filtered = !!q || filters.some((f) => f.active)
  const query = useQuery(
    api.admin.posts.list.queryOptions({
      input: { page, pageSize, q, status, category, locale, ...periodInput(search) },
      placeholderData: keepPreviousData,
    }),
  )
  const publish = useMutation(
    api.admin.posts.publish.mutationOptions({ onSuccess: () => toast.success(t("posts.published")) }),
  )
  const archive = useMutation(
    api.admin.posts.archive.mutationOptions({ onSuccess: () => toast.success(t("posts.archived")) }),
  )
  const remove = useMutation(
    api.admin.posts.remove.mutationOptions({ onSuccess: () => toast.success(t("common.deleted")) }),
  )
  return (
    <Page title={t("posts.title")} description={t("posts.description")}>
      <FilterBar
        actions={
          can("post:create") && (
            <ListAction nativeButton={false} render={<Link to="/posts/$id" params={{ id: "new" }} />}>
              {t("posts.create")}
            </ListAction>
          )
        }
        query={query}
        filtered={filtered}
        onReset={() => void navigate({ search: { pageSize } })}
        search={
          <SearchInput
            value={q}
            placeholder={t("posts.searchPlaceholder")}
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
            header: t("posts.fields.title"),
            cell: (r) => (
              <Link
                to="/posts/$id"
                params={{ id: r.id }}
                className="block max-w-88 truncate font-medium hover:underline"
              >
                {r.title}
              </Link>
            ),
          },
          {
            key: "category",
            header: t("posts.fields.category"),
            cell: (r) => <span className="block max-w-32 truncate">{r.category || "—"}</span>,
          },
          {
            key: "locale",
            header: t("posts.fields.locale"),
            cell: (r) => localeNames[r.locale as Locale] ?? r.locale,
          },
          {
            key: "status",
            header: t("common.status"),
            cell: (r) => (
              <Badge
                variant={
                  r.status === "published" ? "default" : r.status === "scheduled" ? "secondary" : "outline"
                }
              >
                {t(`posts.status.${r.status}`)}
              </Badge>
            ),
          },
          {
            key: "publishedAt",
            header: t("posts.fields.publishedAt"),
            cell: (r) => f.dateTime(r.publishedAt),
          },
          { key: "updatedAt", header: t("common.updatedAt"), cell: (r) => f.dateTime(r.updatedAt) },
          {
            key: "actions",
            className: "w-12 text-right",
            cell: (r) => (
              <RowMenu
                actions={[
                  {
                    label: t("posts.publish"),
                    hidden: !can("post:publish") || r.status === "published",
                    onClick: () => publish.mutate({ id: r.id }),
                  },
                  {
                    label: t("posts.archive"),
                    hidden: !can("post:publish") || !["published", "scheduled"].includes(r.status),
                    onClick: () => archive.mutate({ id: r.id }),
                  },
                  {
                    label: t("common.delete"),
                    hidden: !can("post:delete"),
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
    </Page>
  )
}
