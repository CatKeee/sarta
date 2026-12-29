import { Button } from "@app/ui/components/button"
import { Progress } from "@app/ui/components/progress"
import { cn } from "@app/ui/lib/utils"
import { CircleCheckIcon, RotateCwIcon, XIcon } from "lucide-react"
import { useTranslations } from "use-intl"
import { useFormat } from "@/lib/format"
import { errorText } from "@/lib/i18n"
import { canRetry, useLocalImage, type UploadItem } from "@/lib/upload"
import { FileThumbnail } from "./file-thumbnail.tsx"

/** One file being uploaded, or already there: picture or icon, name, size, progress, and what can be done about it */
export function UploadRow({
  name,
  size,
  mime,
  src,
  file,
  status,
  progress = 0,
  error,
  onRetry,
  onRemove,
  className,
}: {
  name: string
  size: number
  mime: string
  /** Picture of a file that is already uploaded */
  src?: string
  /** The file on this computer, if it hasn't been */
  file?: File
  /** Left out: it hasn't been started */
  status?: UploadItem["status"]
  progress?: number
  /** Error code */
  error?: string
  onRetry?: () => void
  /** Cancels while uploading, removes otherwise */
  onRemove?: () => void
  className?: string
}) {
  const t = useTranslations("common")
  const f = useFormat()
  const local = useLocalImage(file)
  const active = status === "waiting" || status === "uploading"
  const failed = status === "failed"
  return (
    <div className={cn("flex items-center gap-3 text-sm", className)}>
      <FileThumbnail mime={mime} src={src ?? local} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate" title={name}>
          {name}
        </span>
        {status === "uploading" ? (
          <div className="flex items-center gap-2">
            <Progress className="flex-1" value={progress * 100} aria-label={name} />
            <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">
              {Math.round(progress * 100)}%
            </span>
          </div>
        ) : (
          <span className={cn("text-xs", failed ? "text-destructive" : "text-muted-foreground")}>
            {f.bytes(size)}
            {status && ` · ${failed && error ? errorText(error) : t(`uploadStatus.${status}`)}`}
          </span>
        )}
      </div>
      {status === "done" && <CircleCheckIcon className="size-4 shrink-0 text-success" />}
      {onRetry && ((failed && canRetry(error)) || status === "canceled") && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`${t("retry")} ${name}`}
          title={t("retry")}
          onClick={onRetry}
        >
          <RotateCwIcon />
        </Button>
      )}
      {onRemove && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`${t(active ? "cancel" : "remove")} ${name}`}
          title={t(active ? "cancel" : "remove")}
          onClick={onRemove}
        >
          <XIcon />
        </Button>
      )}
    </div>
  )
}
