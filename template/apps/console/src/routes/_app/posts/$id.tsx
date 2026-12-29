import type { ApiOutputs } from "@app/contract"
import { PostInput } from "@app/contract/modules/posts"
import { localeNames, locales } from "@app/i18n"
// #if ai
import type { Locale } from "@app/i18n"
// #endif
import { DateField } from "@app/ui/blocks/date-picker"
import { Button } from "@app/ui/components/button"
import { FieldGroup } from "@app/ui/components/field"
import { Skeleton } from "@app/ui/components/skeleton"
import { Spinner } from "@app/ui/components/spinner"
import { useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute, useBlocker } from "@tanstack/react-router"
// #if ai
import { SparklesIcon } from "lucide-react"
// #endif
import { useState } from "react"
import { toast } from "sonner"
import { useLocale, useTranslations } from "use-intl"
import { z } from "zod"
import { FormDialog } from "@/components/dialogs"
import { SelectField, TextareaField, TextField } from "@app/ui/blocks/fields"
import { ErrorState, Page, PageBody } from "@/components/page"
import { ImageField } from "@/components/image-field"
import { MarkdownField } from "@/components/markdown-field"
import { api } from "@/lib/api"
import { useForm } from "@app/ui/blocks/form"
import { useCan } from "@/lib/session"

export const Route = createFileRoute("/_app/posts/$id")({ component: PostPage })
type Post = ApiOutputs["admin"]["posts"]["get"]

function PostPage() {
  const t = useTranslations("posts")
  const { id } = Route.useParams()
  const isNew = id === "new"
  const { data, error, refetch } = useQuery(
    api.admin.posts.get.queryOptions({ input: { id }, enabled: !isNew }),
  )
  if (isNew) return <Editor key="new" />
  if (data) return <Editor key={data.id} post={data} />
  return (
    <Page title={t("edit")} back="/posts">
      <PageBody>
        {error ? (
          <ErrorState error={error} retry={() => void refetch()} />
        ) : (
          <Skeleton className="h-96 w-full" />
        )}
      </PageBody>
    </Page>
  )
}

function Editor({ post }: { post?: Post }) {
  const t = useTranslations()
  const can = useCan()
  const locale = useLocale()
  const navigate = Route.useNavigate()
  const [scheduling, setScheduling] = useState(false)
  const initial = (p?: Post): z.input<typeof PostInput> => ({
    slug: p?.slug ?? "",
    title: p?.title ?? "",
    summary: p?.summary ?? "",
    content: p?.content ?? "",
    coverUrl: p?.coverUrl ?? null,
    category: p?.category ?? "",
    locale: p?.locale ?? locale,
  })
  const form = useForm(PostInput, initial(post))
  const { values, errors, set } = form
  const categories = useQuery(api.admin.posts.categories.queryOptions({ input: { locale: values.locale } }))
  const editable = can(post ? "post:update" : "post:create")
  useBlocker({
    shouldBlockFn: ({ current, next }) =>
      form.dirty && current.pathname !== next.pathname && !confirm(t("common.unsaved")),
    enableBeforeUnload: () => form.dirty,
  })

  const saved = (p: Post) => {
    form.reset(initial(p))
    toast.success(t("common.saved"))
  }
  const create = useMutation(
    api.admin.posts.create.mutationOptions({
      onSuccess: (p) => {
        saved(p)
        setTimeout(() => void navigate({ to: "/posts/$id", params: { id: p.id }, replace: true }))
      },
    }),
  )
  const update = useMutation(api.admin.posts.update.mutationOptions({ onSuccess: saved }))
  const publish = useMutation(
    api.admin.posts.publish.mutationOptions({
      onSuccess: (p) => {
        setScheduling(false)
        toast.success(t(p.status === "scheduled" ? "posts.scheduled" : "posts.published"))
      },
    }),
  )
  const archive = useMutation(
    api.admin.posts.archive.mutationOptions({ onSuccess: () => toast.success(t("posts.archived")) }),
  )
  // #if ai
  const summarize = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/admin/posts/summarize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          content: values.content,
          language: localeNames[values.locale as Locale] ?? values.locale,
        }),
      })
      if (!response.ok || !response.body)
        throw Object.assign(new Error("summarize"), {
          code: ((await response.json().catch(() => ({}))) as { code?: string }).code ?? "AI_UPSTREAM_ERROR",
        })
      let text = ""
      for await (const chunk of response.body.pipeThrough(
        new TextDecoderStream(),
      ) as unknown as AsyncIterable<string>)
        set("summary", (text += chunk).slice(0, 500))
      if (!text) throw Object.assign(new Error("summarize"), { code: "AI_UPSTREAM_ERROR" })
    },
  })
  // #endif
  const saving = create.isPending || update.isPending
  const canPublish = post && can("post:publish") && !form.dirty
  return (
    <Page
      back="/posts"
      title={t(post ? "posts.edit" : "posts.create")}
      description={post && t(`posts.status.${post.status}`)}
      actions={
        <>
          {canPublish && ["published", "scheduled"].includes(post.status) && (
            <Button
              variant="outline"
              disabled={archive.isPending}
              onClick={() => archive.mutate({ id: post.id })}
            >
              {t("posts.archive")}
            </Button>
          )}
          {canPublish && post.status !== "published" && (
            <>
              <Button variant="outline" onClick={() => setScheduling(true)}>
                {t("posts.schedule")}
              </Button>
              <Button
                variant="outline"
                disabled={publish.isPending}
                onClick={() => publish.mutate({ id: post.id })}
              >
                {t("posts.publish")}
              </Button>
            </>
          )}
          {editable && (
            <Button form="post" type="submit" disabled={saving || (!!post && !form.dirty)}>
              {saving && <Spinner />}
              {t("common.save")}
            </Button>
          )}
        </>
      }
    >
      <PageBody className="max-w-6xl">
        <form
          id="post"
          noValidate
          onSubmit={form.submit((v) => (post ? update.mutate({ id: post.id, ...v }) : create.mutate(v)))}
        >
          <fieldset disabled={!editable} className="grid gap-8 lg:grid-cols-[1fr_18rem]">
            <FieldGroup>
              <TextField
                label={t("posts.fields.title")}
                value={values.title}
                error={errors.title}
                onChange={(v) => set("title", v)}
              />
              <MarkdownField
                label={t("posts.fields.content")}
                hint={t("posts.contentHint")}
                className="min-h-96 font-mono"
                disabled={!editable}
                value={values.content ?? ""}
                error={errors.content}
                onChange={(v) => set("content", v)}
              />
            </FieldGroup>
            <FieldGroup>
              <TextField
                label={t("posts.fields.slug")}
                hint={t("posts.slugHint")}
                value={values.slug}
                error={errors.slug}
                onChange={(v) => set("slug", v)}
              />
              <SelectField
                label={t("posts.fields.locale")}
                value={values.locale}
                error={errors.locale}
                onChange={(v) => set("locale", v)}
                options={locales.map((l) => ({ value: l as string, label: localeNames[l] }))}
              />
              <TextField
                label={t("posts.fields.category")}
                hint={t("posts.categoryHint")}
                list="post-categories"
                autoComplete="off"
                value={values.category ?? ""}
                error={errors.category}
                onChange={(v) => set("category", v)}
              />
              <datalist id="post-categories">
                {categories.data?.map(({ name }) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <TextareaField
                label={t("posts.fields.summary")}
                value={values.summary ?? ""}
                error={errors.summary}
                onChange={(v) => set("summary", v)}
              />
              {/* #if ai */}
              {can("post:update") && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={!values.content || summarize.isPending}
                  onClick={() => summarize.mutate()}
                >
                  {summarize.isPending ? <Spinner /> : <SparklesIcon />}
                  {t("posts.summarize")}
                </Button>
              )}
              {/* #endif */}
              <ImageField
                label={t("posts.fields.cover")}
                wide
                disabled={!editable}
                value={values.coverUrl ?? ""}
                onChange={(v) => set("coverUrl", v || null)}
              />
            </FieldGroup>
          </fieldset>
        </form>
      </PageBody>
      {scheduling && post && (
        <ScheduleForm
          pending={publish.isPending}
          onClose={() => setScheduling(false)}
          onSubmit={(at) => publish.mutate({ id: post.id, at })}
        />
      )}
    </Page>
  )
}

const ScheduleSchema = z.object({ at: z.date() })
function ScheduleForm({
  pending,
  onClose,
  onSubmit,
}: {
  pending: boolean
  onClose: () => void
  onSubmit: (at: Date) => void
}) {
  const t = useTranslations("posts")
  // Suggest the next full hour
  const [at] = useState(() => new Date(Math.ceil((Date.now() + 1) / 3_600_000) * 3_600_000))
  const form = useForm(ScheduleSchema, { at })
  return (
    <FormDialog
      title={t("schedule")}
      submitText={t("schedule")}
      pending={pending}
      onClose={onClose}
      onSubmit={form.submit((v) => onSubmit(v.at))}
    >
      <DateField
        label={t("scheduleAt")}
        withTime
        clearable={false}
        only="future"
        value={form.values.at}
        error={form.errors.at}
        onChange={(v) => v && form.set("at", v)}
      />
    </FormDialog>
  )
}
