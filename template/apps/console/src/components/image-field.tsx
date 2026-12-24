import type { UploadPurpose } from "@app/contract/modules/files"
import { FieldShell, TextField, type FieldProps } from "@app/ui/blocks/fields"
import { Button } from "@app/ui/components/button"
import { Spinner } from "@app/ui/components/spinner"
import { cn } from "@app/ui/lib/utils"
import { useMutation } from "@tanstack/react-query"
import { ImageIcon } from "lucide-react"
import { useId, useRef } from "react"
import { useTranslations } from "use-intl"
import { useCan } from "@/lib/session"
import { uploadFile } from "@/lib/upload"
import { acceptOf, useDrop, useUploadHint } from "./dropzone.tsx"

/** One image, stored as its address: preview, upload by click or drop, replace, remove */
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
  const input = useRef<HTMLInputElement>(null)
  const limits = useUploadHint(purpose)
  const upload = useMutation({
    mutationFn: (file: File) => uploadFile(file, { purpose }),
    onSuccess: (file) => onChange(file.url),
  })
  const drop = useDrop((files) => upload.mutate(files[0]!), disabled || upload.isPending)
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
  return (
    <FieldShell
      id={id}
      label={label}
      error={error}
      hint={
        <>
          {hint}
          {hint && <br />}
          {limits}
        </>
      }
    >
      <input
        ref={input}
        type="file"
        hidden
        accept={acceptOf(purpose)}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) upload.mutate(file)
        }}
      />
      <div {...drop.props} className={cn("flex gap-3", wide ? "flex-col" : "items-center")}>
        <div
          className={cn(
            "grid shrink-0 place-items-center overflow-hidden rounded-lg border",
            wide ? "aspect-video w-full" : "size-16 p-2",
            dark ? "dark bg-background text-foreground" : "bg-muted/50",
            drop.over && "border-primary",
          )}
        >
          {value ? (
            <img src={value} alt="" className={cn("size-full", wide ? "object-cover" : "object-contain")} />
          ) : (
            <ImageIcon className="size-5 text-muted-foreground" />
          )}
        </div>
        <div className="flex gap-2">
          <Button
            id={id}
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || upload.isPending}
            onClick={() => input.current?.click()}
          >
            {upload.isPending && <Spinner />}
            {t(upload.isPending ? "uploading" : value ? "replace" : "upload")}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || upload.isPending}
              onClick={() => onChange("")}
            >
              {t("remove")}
            </Button>
          )}
        </div>
      </div>
    </FieldShell>
  )
}
