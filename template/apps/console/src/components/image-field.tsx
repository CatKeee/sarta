import type { UploadPurpose } from "@app/contract/modules/files"
import { FieldShell, TextField, type FieldProps } from "@app/ui/blocks/fields"
import { Button } from "@app/ui/components/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@app/ui/components/dialog"
import { Progress } from "@app/ui/components/progress"
import { cn } from "@app/ui/lib/utils"
import { ImageOffIcon, ImagePlusIcon, Maximize2Icon, RotateCwIcon, XIcon } from "lucide-react"
import { useId, useState } from "react"
import { useTranslations } from "use-intl"
import { errorText } from "@/lib/i18n"
import { useCan } from "@/lib/session"
import { canRetry, useLocalImage, useUpload } from "@/lib/upload"
import { pastedFiles, useDrop, useFilePicker, useUploadHint } from "./dropzone.tsx"

/** Loads a picture before it is needed, so replacing the local copy with it doesn't flicker */
async function preload(src: string) {
  const image = new Image()
  image.src = src
  await image.decode().catch(() => {}) // a broken one shows as broken
}

/**
 * One picture, stored as its address. The picture is the control: click, drop or paste to choose one,
 * buttons in its corner to look at it or take it away.
 */
export function ImageField({
  label,
  hint,
  error,
  value,
  onChange,
  purpose = "image",
  wide,
  dark,
  disabled,
}: FieldProps & {
  value: string
  onChange: (value: string) => void
  purpose?: UploadPurpose
  /** Covers and sharing images instead of logos */
  wide?: boolean
  /** Preview on a dark background */
  dark?: boolean
  disabled?: boolean
}) {
  const t = useTranslations("common")
  const can = useCan()
  const id = useId()
  const limits = useUploadHint(purpose)
  const [viewing, setViewing] = useState(false)
  const [broken, setBroken] = useState<string>()
  const upload = useUpload({
    purpose,
    onUploaded: async (file) => {
      await preload(file.url)
      onChange(file.url)
    },
  })
  const { current, busy } = upload
  const local = useLocalImage(current?.file)
  const choose = ([file]: File[]) => file && upload.start(file)
  const picker = useFilePicker({ purpose, onFiles: choose })
  const drop = useDrop(choose, disabled)
  // Without permission to upload, an address can still be entered
  if (!can("file:create"))
    return (
      <TextField
        label={label}
        hint={hint}
        error={error}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    )
  const retryable = !!current?.error && canRetry(current.error)
  /** The file itself was no good, so the field goes back to what it had */
  const rejected = !!current?.error && !retryable
  const src = current && !rejected ? local : value
  const shown = !!src && src !== broken
  const corner =
    "bg-background/80 text-foreground opacity-0 group-focus-within/image:opacity-100 group-hover/image:opacity-100 hover:bg-background pointer-coarse:opacity-100"
  return (
    <FieldShell
      id={id}
      label={label}
      error={current?.error ? errorText(current.error) : error}
      hint={
        <>
          {hint}
          {hint && !wide && <br />}
          {/* Large ones have room for it inside, as long as they are empty */}
          {!wide && limits}
        </>
      }
    >
      {picker.input}
      <div
        {...drop.props}
        onPaste={(e) => {
          const files = pastedFiles(e)
          if (!files.length || disabled) return
          e.preventDefault()
          choose(files)
        }}
        className={cn(
          "group/image relative overflow-hidden rounded-lg border bg-muted/50 transition-colors has-[[data-choose]:focus-visible]:border-ring has-[[data-choose]:focus-visible]:ring-3 has-[[data-choose]:focus-visible]:ring-ring/50",
          wide ? "aspect-video w-full" : "size-24",
          // The field stretches its children
          !wide && "w-24!",
          !src && (!current || rejected) && "border-dashed border-input not-has-disabled:hover:bg-muted",
          dark && "dark bg-background text-foreground",
          drop.over && "border-primary",
          (current?.error || error) && "border-destructive",
        )}
      >
        {shown ? (
          <img
            src={src}
            alt=""
            onError={() => setBroken(src)}
            className={cn(
              "size-full transition-opacity",
              wide ? "object-cover" : "object-contain p-2",
              current && !rejected && "opacity-40",
            )}
          />
        ) : (
          <span className="flex size-full flex-col items-center justify-center gap-1 p-3 text-center text-sm text-muted-foreground">
            {src ? <ImageOffIcon className="size-5" /> : <ImagePlusIcon className="size-5" />}
            {wide && (!current || rejected) && (
              <>
                <span className="font-medium text-foreground">
                  {t(src ? "image.broken" : drop.over ? "drop.release" : "image.choose")}
                </span>
                <span className="text-xs">{limits}</span>
              </>
            )}
          </span>
        )}
        <button
          id={id}
          type="button"
          data-choose
          disabled={disabled || busy}
          aria-label={value ? t("replace") : t("image.choose")}
          title={value && !current ? t("replace") : undefined}
          onClick={picker.open}
          className="absolute inset-0 outline-none"
        />
        {current &&
          (current.error ? (
            retryable && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <Button
                  type="button"
                  variant="secondary"
                  size={wide ? "sm" : "icon-sm"}
                  aria-label={t("retry")}
                  className="pointer-events-auto"
                  onClick={upload.retry}
                >
                  <RotateCwIcon />
                  {wide && t("retry")}
                </Button>
              </div>
            )
          ) : (
            <div className="pointer-events-none absolute inset-x-2 bottom-2 flex flex-col gap-1 text-center text-xs font-medium tabular-nums">
              {Math.round(current.progress * 100)}%
              <Progress value={current.progress * 100} aria-label={t("uploading")} />
            </div>
          ))}
        <div className="absolute top-1.5 right-1.5 flex gap-1">
          {shown && !current && (
            <Button
              type="button"
              variant="secondary"
              size="icon-xs"
              aria-label={t("image.view")}
              title={t("image.view")}
              className={corner}
              onClick={() => setViewing(true)}
            >
              <Maximize2Icon />
            </Button>
          )}
          {(current || (value && !disabled)) && (
            <Button
              type="button"
              variant="secondary"
              size="icon-xs"
              aria-label={t(busy ? "cancel" : "remove")}
              title={t(busy ? "cancel" : "remove")}
              className={cn(corner, current && "opacity-100")}
              // Taking away a failed one brings back the picture that was there before
              onClick={() => (current ? upload.cancel() : onChange(""))}
            >
              <XIcon />
            </Button>
          )}
        </div>
      </div>
      {viewing && (
        <Dialog open onOpenChange={setViewing}>
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>{label}</DialogTitle>
            </DialogHeader>
            <div
              className={cn(
                "grid place-items-center overflow-hidden rounded-lg border bg-muted/50",
                dark && "dark bg-background",
              )}
            >
              <img src={value} alt="" className="max-h-[70dvh] object-contain" />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </FieldShell>
  )
}
