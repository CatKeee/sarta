import type { ApiOutputs } from "@app/contract"
import { admin, FileType } from "@app/contract/modules/files"
import { errorCode } from "@app/contract/client"
import { TextField } from "@app/ui/blocks/fields"
import { useForm } from "@app/ui/blocks/form"
import { Badge } from "@app/ui/components/badge"
import { Button } from "@app/ui/components/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@app/ui/components/dialog"
import { FieldDescription } from "@app/ui/components/field"
import { ToggleGroup, ToggleGroupItem } from "@app/ui/components/toggle-group"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { FolderIcon, UploadIcon } from "lucide-react"
import { useEffect, useState } from "react"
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
  periodFilter,
  periodInput,
  periodSearch,
  SearchInput,
  useCreateLink,
} from "@/components/data-table"
import { FormDialog, useConfirm } from "@/components/dialogs"
import { Dropzone, useDrop, usePaste } from "@/components/dropzone"
import { FileThumbnail } from "@/components/file-thumbnail"
import { Page } from "@/components/page"
import { RowMenu } from "@/components/row-menu"
import { UploadRow } from "@/components/upload-row"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { errorText } from "@/lib/i18n"
import { useCan } from "@/lib/session"
import { canRetry, useUploads } from "@/lib/upload"

const Visibility = z.enum(["public", "private"])
export const Route = createFileRoute("/_app/files")({
  staticData: {
    nav: {
      title: "files",
      group: "content",
      order: 50,
      icon: FolderIcon,
      permission: "file:read",
      action: { label: "upload", permission: "file:create" },
    },
  },
  validateSearch: listSearch.extend({
    ...periodSearch,
    ...createSearch,
    type: FileType.optional().catch(undefined),
    visibility: Visibility.optional().catch(undefined),
  }),
  component: FilesPage,
})
type FileRow = ApiOutputs["admin"]["files"]["list"]["items"][number]

const isImage = (file: FileRow) => file.mime.startsWith("image/")

function FilesPage() {
  const t = useTranslations()
  const f = useFormat()
  const can = useCan()
  const confirm = useConfirm()
  const search = Route.useSearch()
  const { page = 1, pageSize, q, type, visibility } = search
  const navigate = Route.useNavigate()
  /** Any change of filter starts again from the first page */
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (s) => ({ ...s, ...next, page: undefined }) })
  const filters = [
    choiceFilter(
      t("files.type"),
      type,
      FileType.options.map((o) => ({ value: o, label: t(`files.types.${o}`) })),
      (v) => filter({ type: v }),
    ),
    choiceFilter(
      t("files.visibility"),
      visibility,
      Visibility.options.map((o) => ({ value: o, label: t(`files.${o}`) })),
      (v) => filter({ visibility: v }),
    ),
    periodFilter(t("files.uploadedAt"), search, filter),
  ]
  const filtered = !!q || filters.some((f) => f.active)
  /** Files dropped on the page open the dialog with them already in the list */
  const [uploading, setUploading] = useState<File[]>()
  useCreateLink(() => setUploading([]), can("file:create"))
  const [preview, setPreview] = useState<FileRow>()
  const [renaming, setRenaming] = useState<FileRow>()
  const receives = can("file:create") && !uploading
  const drop = useDrop(setUploading, !receives)
  usePaste(setUploading, !receives || !!preview || !!renaming)
  const query = useQuery(
    api.admin.files.list.queryOptions({
      input: {
        page,
        pageSize,
        q,
        type,
        public: visibility && visibility === "public",
        ...periodInput(search),
      },
      placeholderData: keepPreviousData,
    }),
  )
  const update = useMutation(
    api.admin.files.update.mutationOptions({ onSuccess: () => toast.success(t("common.saved")) }),
  )
  const remove = useMutation(
    api.admin.files.remove.mutationOptions({ onSuccess: () => toast.success(t("common.deleted")) }),
  )
  const copy = (r: FileRow) =>
    void navigator.clipboard
      .writeText(new URL(r.url, location.origin).href)
      .then(() => toast.success(t("common.copied")))
  return (
    <div {...drop.props} className="relative h-full min-h-0">
      <Page title={t("files.title")} description={t("files.description")}>
        <FilterBar
          actions={
            can("file:create") && (
              <ListAction icon={<UploadIcon />} onClick={() => setUploading([])}>
                {t("files.upload")}
              </ListAction>
            )
          }
          query={query}
          filtered={filtered}
          onReset={() => void navigate({ search: { pageSize } })}
          search={
            <SearchInput
              value={q}
              placeholder={t("files.searchPlaceholder")}
              onChange={(v) => filter({ q: v })}
            />
          }
          filters={filters}
        />
        <DataTable
          query={query}
          paging={{
            page,
            pageSize,
            onChange: (next) => void navigate({ search: (s) => ({ ...s, ...next }) }),
          }}
          filtered={filtered}
          columns={[
            {
              key: "name",
              header: t("common.name"),
              cell: (r) => (
                <button
                  type="button"
                  aria-label={t("files.preview", { name: r.name })}
                  onClick={() => setPreview(r)}
                  className="flex max-w-full items-center gap-3 rounded-md text-left font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 md:max-w-sm"
                >
                  <FileThumbnail mime={r.mime} src={isImage(r) ? r.url : undefined} />
                  <span className="truncate">{r.name}</span>
                </button>
              ),
            },
            {
              key: "type",
              header: t("files.type"),
              cell: (r) => <span className="block max-w-48 truncate text-muted-foreground">{r.mime}</span>,
            },
            {
              key: "size",
              header: t("files.size"),
              cell: (r) => <span className="tabular-nums">{f.bytes(r.size)}</span>,
            },
            {
              key: "visibility",
              header: t("files.visibility"),
              cell: (r) => (
                <Badge variant={r.public ? "secondary" : "outline"}>
                  {t(r.public ? "files.public" : "files.private")}
                </Badge>
              ),
            },
            { key: "uploader", header: t("files.uploader"), cell: (r) => r.uploader ?? "—" },
            { key: "createdAt", header: t("common.createdAt"), cell: (r) => f.dateTime(r.createdAt) },
            {
              key: "actions",
              className: "w-12 text-right",
              cell: (r) => (
                <RowMenu
                  actions={[
                    { label: t("files.copyLink"), onClick: () => copy(r) },
                    { label: t("common.download"), onClick: () => location.assign(`${r.url}?download=1`) },
                    {
                      label: t("files.rename"),
                      hidden: !can("file:update"),
                      onClick: () => setRenaming(r),
                    },
                    {
                      label: t("files.makePublic"),
                      hidden: !can("file:update") || r.public,
                      onClick: () =>
                        confirm({
                          title: t("files.makePublicConfirm", { name: r.name }),
                          description: t("files.makePublicHint"),
                          confirmText: t("files.makePublic"),
                          destructive: false,
                          action: () => update.mutateAsync({ id: r.id, public: true }),
                        }),
                    },
                    {
                      label: t("files.makePrivate"),
                      hidden: !can("file:update") || !r.public,
                      onClick: () => update.mutate({ id: r.id, public: false }),
                    },
                    {
                      label: t("common.delete"),
                      hidden: !can("file:delete"),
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
      </Page>
      {drop.over && (
        <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-xl border-2 border-dashed border-primary bg-background/80 font-medium">
          {t("files.upload")}
        </div>
      )}
      {uploading && <UploadDialog initial={uploading} onClose={() => setUploading(undefined)} />}
      {preview && (
        <Preview file={preview} onCopy={() => copy(preview)} onClose={() => setPreview(undefined)} />
      )}
      {renaming && <Rename file={renaming} onClose={() => setRenaming(undefined)} />}
    </div>
  )
}

function UploadDialog({ initial, onClose }: { initial: File[]; onClose: () => void }) {
  const t = useTranslations()
  const [visibility, setVisibility] = useState<z.output<typeof Visibility>>("private")
  // Dropped and pasted files wait here, so visibility can be chosen before anything is sent
  const [picked, setPicked] = useState(initial)
  const uploads = useUploads()
  const { items, busy } = uploads
  const start = (files: File[]) => {
    uploads.add(files, visibility === "public")
    setPicked([])
  }
  usePaste((files) => setPicked((list) => [...list, ...files]))
  useEffect(() => {
    if (!busy) return
    const stop = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", stop)
    return () => window.removeEventListener("beforeunload", stop)
  }, [busy])
  const done = items.filter((i) => i.status === "done")
  const failed = items.filter((i) => i.status === "failed")
  const listed = picked.length + items.length > 0
  return (
    // While files are being sent only the button closes it, so a stray click doesn't cancel them
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>{t("files.upload")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <ToggleGroup
            aria-label={t("files.visibility")}
            variant="outline"
            value={[visibility]}
            onValueChange={([v]) => v && setVisibility(v as typeof visibility)}
          >
            {(["private", "public"] as const).map((v) => (
              <ToggleGroupItem key={v} value={v} className="aria-pressed:border-primary">
                {t(`files.${v}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <FieldDescription>{t(`files.${visibility}Hint`)}</FieldDescription>
        </div>
        <Dropzone multiple compact={listed} onFiles={(files) => start([...picked, ...files])} />
        {listed && (
          <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border">
            {picked.map((file, i) => (
              <li key={`${file.name}-${file.lastModified}-${i}`} className="px-3 py-2">
                <UploadRow
                  name={file.name}
                  size={file.size}
                  mime={file.type}
                  file={file}
                  onRemove={() => setPicked(picked.toSpliced(i, 1))}
                />
              </li>
            ))}
            {items.map((item) => (
              <li key={item.key} className="px-3 py-2">
                <UploadRow
                  name={item.file.name}
                  size={item.file.size}
                  mime={item.file.type}
                  file={item.file}
                  status={item.status}
                  progress={item.progress}
                  error={item.error}
                  onRetry={() => uploads.retry(item.key)}
                  onRemove={
                    item.status === "done"
                      ? undefined
                      : () =>
                          item.status === "waiting" || item.status === "uploading"
                            ? uploads.cancel(item.key)
                            : uploads.remove(item.key)
                  }
                />
              </li>
            ))}
          </ul>
        )}
        <DialogFooter className="sm:items-center">
          {items.length > 0 && (
            <p role="status" className="text-sm text-muted-foreground max-sm:order-last sm:mr-auto">
              {t("files.progress", { done: done.length, total: items.length })}
              {failed.length > 0 && ` · ${t("files.failed", { count: failed.length })}`}
            </p>
          )}
          {failed.filter((i) => canRetry(i.error)).length > 1 && !busy && (
            <Button variant="outline" onClick={uploads.retryFailed}>
              {t("files.retryFailed")}
            </Button>
          )}
          {busy ? (
            <Button variant="outline" onClick={uploads.cancelAll}>
              {t("files.cancelAll")}
            </Button>
          ) : (
            <Button variant="outline" onClick={onClose}>
              {t("common.close")}
            </Button>
          )}
          {picked.length > 0 && (
            <Button onClick={() => start(picked)}>{t("files.start", { count: picked.length })}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Preview({ file, onCopy, onClose }: { file: FileRow; onCopy: () => void; onClose: () => void }) {
  const t = useTranslations()
  const f = useFormat()
  const kind = isImage(file) ? "image" : file.mime.split("/")[0]
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-8 break-all">{file.name}</DialogTitle>
        </DialogHeader>
        <div className="grid min-h-32 place-items-center overflow-hidden rounded-lg border bg-muted/50">
          {kind === "image" ? (
            <img src={file.url} alt={file.name} className="max-h-[55dvh] object-contain" />
          ) : kind === "video" ? (
            <video src={file.url} controls className="max-h-[55dvh] w-full" />
          ) : kind === "audio" ? (
            <audio src={file.url} controls className="w-full p-4" />
          ) : (
            <p className="text-sm text-muted-foreground">{t("files.noPreview")}</p>
          )}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          {[
            [t("files.type"), file.mime],
            [t("files.size"), f.bytes(file.size)],
            [t("files.visibility"), t(file.public ? "files.public" : "files.private")],
            [t("files.uploader"), file.uploader ?? "—"],
            [t("common.createdAt"), f.dateTime(file.createdAt)],
          ].map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="min-w-0 break-all">{v}</dd>
            </div>
          ))}
        </dl>
        <DialogFooter>
          <Button variant="outline" onClick={onCopy}>
            {t("files.copyLink")}
          </Button>
          <Button nativeButton={false} render={<a href={`${file.url}?download=1`} />}>
            {t("common.download")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const NameSchema = z.object({ name: admin.update["~orpc"].inputSchema!.shape.name.unwrap() })
function Rename({ file, onClose }: { file: FileRow; onClose: () => void }) {
  const t = useTranslations()
  const form = useForm(NameSchema, { name: file.name })
  const update = useMutation(
    api.admin.files.update.mutationOptions({
      onSuccess: () => {
        toast.success(t("common.saved"))
        onClose()
      },
      onError: (error) => form.setErrors({ name: errorText(errorCode(error)) }),
    }),
  )
  return (
    <FormDialog
      title={t("files.rename")}
      onClose={onClose}
      pending={update.isPending}
      onSubmit={form.submit((v) => update.mutate({ id: file.id, ...v }))}
    >
      <TextField
        label={t("common.name")}
        autoFocus
        value={form.values.name}
        error={form.errors.name}
        onChange={(v) => form.set("name", v)}
      />
    </FormDialog>
  )
}
