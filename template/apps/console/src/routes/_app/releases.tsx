import type { ApiOutputs } from "@app/contract"
import { admin, Arch, ArtifactKind, Channel, Platform, ReleaseStatus } from "@app/contract/modules/releases"
import { Badge } from "@app/ui/components/badge"
import { Button } from "@app/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@app/ui/components/card"
import { Skeleton } from "@app/ui/components/skeleton"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { PackageIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import {
  choiceFilter,
  createSearch,
  FilterBar,
  ListAction,
  ListArea,
  listSearch,
  SearchInput,
  useCreateLink,
} from "@/components/data-table"
import { FormDialog, useConfirm } from "@/components/dialogs"
import { FileField } from "@/components/file-field"
import { NumberField, SelectField, TextareaField, TextField } from "@app/ui/blocks/fields"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import type { UploadedFile } from "@app/contract/modules/files"
import { api } from "@/lib/api"
import { useForm } from "@app/ui/blocks/form"
import { useFormat } from "@/lib/format"
import { useCan } from "@/lib/session"
import { z } from "zod"

export const Route = createFileRoute("/_app/releases")({
  staticData: {
    nav: {
      title: "releases",
      group: "content",
      order: 30,
      icon: PackageIcon,
      permission: "release:read",
      action: { label: "create", permission: "release:write" },
    },
  },
  validateSearch: listSearch.extend({
    ...createSearch,
    channel: Channel.optional().catch(undefined),
    status: ReleaseStatus.optional().catch(undefined),
  }),
  component: ReleasesPage,
})
type Release = ApiOutputs["admin"]["releases"]["list"]["items"][number]
const platformNames = { macos: "macOS", windows: "Windows", linux: "Linux" } as const

function ReleasesPage() {
  const t = useTranslations()
  const f = useFormat()
  const can = useCan()
  const confirm = useConfirm()
  const search = Route.useSearch()
  const { page = 1, pageSize, q, channel, status } = search
  const navigate = Route.useNavigate()
  /** Any change of filter starts again from the first page */
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (s) => ({ ...s, ...next, page: undefined }) })
  const filters = [
    choiceFilter(
      t("releases.channel"),
      channel,
      Channel.options.map((c) => ({ value: c, label: t(`releases.channels.${c}`) })),
      (v) => filter({ channel: v }),
    ),
    choiceFilter(
      t("common.status"),
      status,
      ReleaseStatus.options.map((s) => ({ value: s, label: t(`releases.status.${s}`) })),
      (v) => filter({ status: v }),
    ),
  ]
  const filtered = !!q || filters.some((f) => f.active)
  const [dialog, setDialog] = useState<{ type: "form"; row?: Release } | { type: "artifact"; row: Release }>()
  useCreateLink(() => setDialog({ type: "form" }), can("release:write"))
  const query = useQuery(
    api.admin.releases.list.queryOptions({
      input: { page, pageSize, q, channel, status },
      placeholderData: keepPreviousData,
    }),
  )
  const publish = useMutation(
    api.admin.releases.publish.mutationOptions({
      onSuccess: () => toast.success(t("releases.publishedDone")),
    }),
  )
  const withdraw = useMutation(
    api.admin.releases.withdraw.mutationOptions({
      onSuccess: () => toast.success(t("releases.withdrawnDone")),
    }),
  )
  const remove = useMutation(
    api.admin.releases.remove.mutationOptions({ onSuccess: () => toast.success(t("common.deleted")) }),
  )
  const removeArtifact = useMutation(api.admin.releases.removeArtifact.mutationOptions())
  const close = () => setDialog(undefined)
  return (
    <Page title={t("releases.title")} description={t("releases.description")}>
      <FilterBar
        actions={
          can("release:write") && (
            <ListAction onClick={() => setDialog({ type: "form" })}>{t("releases.create")}</ListAction>
          )
        }
        query={query}
        filtered={filtered}
        onReset={() => void navigate({ search: { pageSize } })}
        search={
          <SearchInput
            value={q}
            placeholder={t("releases.searchPlaceholder")}
            onChange={(v) => filter({ q: v })}
          />
        }
        filters={filters}
      />
      <ListArea
        query={query}
        paging={{ page, pageSize, onChange: (next) => void navigate({ search: (s) => ({ ...s, ...next }) }) }}
        filtered={filtered}
      >
        <div className="flex flex-col gap-4 px-4 pb-4">
          {!query.data && <Skeleton className="h-64 w-full" />}
          {query.data?.items.map((r) => {
            const draft = r.status === "draft"
            return (
              <Card key={r.id}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    {r.version}
                    <Badge variant={r.status === "published" ? "default" : "outline"}>
                      {t(`releases.status.${r.status}`)}
                    </Badge>
                    {r.channel === "beta" && <Badge variant="secondary">{t("releases.channels.beta")}</Badge>}
                    {r.rollout < 100 && <Badge variant="secondary">{r.rollout}%</Badge>}
                  </CardTitle>
                  <CardDescription>
                    {f.dateTime(r.publishedAt ?? r.createdAt)}
                    {r.minVersion && ` · ${t("releases.minVersion")} ${r.minVersion}`}
                  </CardDescription>
                  <CardAction className="flex gap-2">
                    {draft && can("release:publish") && (
                      <Button
                        size="sm"
                        onClick={() =>
                          confirm({
                            title: t("releases.publishConfirm", { version: r.version }),
                            description: t("releases.publishHint"),
                            confirmText: t("releases.publish"),
                            destructive: false,
                            action: () => publish.mutateAsync({ id: r.id }),
                          })
                        }
                      >
                        {t("releases.publish")}
                      </Button>
                    )}
                    <RowMenu
                      actions={[
                        {
                          label: t("common.edit"),
                          hidden: !can("release:write"),
                          onClick: () => setDialog({ type: "form", row: r }),
                        },
                        {
                          label: t("releases.withdraw"),
                          hidden: r.status !== "published" || !can("release:publish"),
                          destructive: true,
                          onClick: () =>
                            confirm({
                              title: t("releases.withdrawConfirm", { version: r.version }),
                              description: t("releases.withdrawHint"),
                              confirmText: t("releases.withdraw"),
                              action: () => withdraw.mutateAsync({ id: r.id }),
                            }),
                        },
                        {
                          label: t("common.delete"),
                          hidden: !draft || !can("release:write"),
                          destructive: true,
                          onClick: () =>
                            confirm({
                              title: t("common.confirmDelete", { name: r.version }),
                              description: t("common.irreversible"),
                              action: () => remove.mutateAsync({ id: r.id }),
                            }),
                        },
                      ]}
                    />
                  </CardAction>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  {r.notes && <p className="max-w-prose text-sm whitespace-pre-wrap">{r.notes}</p>}
                  {r.artifacts.length ? (
                    <ul className="divide-y rounded-lg border">
                      {r.artifacts.map((a) => (
                        <li
                          key={a.id}
                          className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 text-sm"
                        >
                          <span className="font-medium">
                            {platformNames[a.platform]} {a.arch}
                          </span>
                          <span className="text-muted-foreground">{t(`releases.kinds.${a.kind}`)}</span>
                          <span className="min-w-0 flex-1 truncate text-muted-foreground">
                            {a.name} · {f.bytes(a.size)}
                          </span>
                          <span className="text-muted-foreground">
                            {t("releases.downloads", { count: a.downloads })}
                          </span>
                          {draft && can("release:write") && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("common.remove")}
                              onClick={() => removeArtifact.mutate({ id: r.id, artifactId: a.id })}
                            >
                              <XIcon />
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("releases.noArtifacts")}</p>
                  )}
                  {draft && can("release:write") && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="self-start"
                      onClick={() => setDialog({ type: "artifact", row: r })}
                    >
                      {t("releases.addArtifact")}
                    </Button>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </ListArea>
      {dialog?.type === "form" && <ReleaseForm row={dialog.row} onClose={close} />}
      {dialog?.type === "artifact" && <ArtifactForm row={dialog.row} onClose={close} />}
    </Page>
  )
}

const ReleaseSchema = admin.create["~orpc"].inputSchema!
function ReleaseForm({ row, onClose }: { row?: Release; onClose: () => void }) {
  const t = useTranslations("releases")
  const saved = useTranslations("common")("saved")
  const form = useForm(ReleaseSchema, {
    version: row?.version ?? "",
    channel: row?.channel ?? "stable",
    notes: row?.notes ?? "",
    minVersion: row?.minVersion ?? "",
    rollout: row?.rollout ?? 100,
  })
  const { values, errors, set } = form
  const options = {
    onSuccess: () => {
      toast.success(saved)
      onClose()
    },
  }
  const create = useMutation(api.admin.releases.create.mutationOptions(options))
  const update = useMutation(api.admin.releases.update.mutationOptions(options))
  return (
    <FormDialog
      title={row ? `${t("edit")} ${row.version}` : t("create")}
      onClose={onClose}
      pending={create.isPending || update.isPending}
      onSubmit={form.submit(({ version, channel, ...v }) =>
        row ? update.mutate({ id: row.id, ...v }) : create.mutate({ version, channel, ...v }),
      )}
    >
      {!row && (
        <>
          <TextField
            label={t("version")}
            placeholder="1.0.0"
            value={values.version}
            error={errors.version}
            onChange={(v) => set("version", v)}
          />
          <SelectField
            label={t("channel")}
            value={values.channel}
            onChange={(v) => set("channel", v)}
            options={Channel.options.map((c) => ({ value: c, label: t(`channels.${c}`) }))}
          />
        </>
      )}
      <TextareaField
        label={t("notes")}
        value={values.notes ?? ""}
        error={errors.notes}
        onChange={(v) => set("notes", v)}
      />
      <TextField
        label={t("minVersion")}
        hint={t("minVersionHint")}
        value={values.minVersion ?? ""}
        error={errors.minVersion}
        onChange={(v) => set("minVersion", v)}
      />
      <NumberField
        label={t("rollout")}
        value={values.rollout ?? 100}
        error={errors.rollout}
        onChange={(v) => set("rollout", v)}
      />
    </FormDialog>
  )
}

const ArtifactSchema = z.object({
  fileId: z.string().min(1),
  platform: Platform,
  arch: Arch,
  kind: ArtifactKind,
  signature: z.string().max(2000),
  build: z.string().max(60),
})
function ArtifactForm({ row, onClose }: { row: Release; onClose: () => void }) {
  const t = useTranslations("releases")
  const [file, setFile] = useState<UploadedFile>()
  const form = useForm(ArtifactSchema, {
    fileId: "",
    platform: "macos",
    arch: "arm64",
    kind: "installer",
    signature: "",
    build: "",
  })
  const { values, errors, set } = form
  const add = useMutation(api.admin.releases.addArtifact.mutationOptions({ onSuccess: onClose }))
  return (
    <FormDialog
      title={`${t("addArtifact")} · ${row.version}`}
      onClose={onClose}
      pending={add.isPending}
      onSubmit={form.submit((v) => add.mutate({ id: row.id, ...v }))}
    >
      <FileField
        label={t("file")}
        value={file}
        error={errors.fileId}
        onChange={(next) => {
          setFile(next)
          set("fileId", next?.id ?? "")
        }}
      />
      <SelectField
        label={t("kind")}
        value={values.kind}
        onChange={(v) => set("kind", v)}
        options={ArtifactKind.options.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
      />
      <SelectField
        label={t("platform")}
        value={values.platform}
        onChange={(v) => set("platform", v)}
        options={Platform.options.map((p) => ({ value: p, label: platformNames[p] }))}
      />
      <SelectField
        label={t("arch")}
        value={values.arch}
        onChange={(v) => set("arch", v)}
        options={Arch.options.map((a) => ({ value: a, label: a }))}
      />
      {(values.kind === "tauri" || values.kind === "sparkle") && (
        <TextareaField
          label={t("signature")}
          className="font-mono"
          value={values.signature}
          error={errors.signature}
          onChange={(v) => set("signature", v)}
        />
      )}
      {values.kind === "sparkle" && (
        <TextField
          label={t("build")}
          value={values.build}
          error={errors.build}
          onChange={(v) => set("build", v)}
        />
      )}
    </FormDialog>
  )
}
