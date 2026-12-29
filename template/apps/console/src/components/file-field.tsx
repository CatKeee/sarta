import type { UploadedFile, UploadPurpose } from "@app/contract/modules/files"
import { FieldShell, type FieldProps } from "@app/ui/blocks/fields"
import { useId } from "react"
import { useUpload } from "@/lib/upload"
import { Dropzone } from "./dropzone.tsx"
import { UploadRow } from "./upload-row.tsx"

/** One file of a form: click, drop, progress, cancel, retry, remove. For pictures use ImageField */
export function FileField({
  label,
  hint,
  error,
  value,
  onChange,
  purpose,
  public: isPublic,
  disabled,
}: FieldProps & {
  value?: UploadedFile
  onChange: (file: UploadedFile | undefined) => void
  purpose?: UploadPurpose
  public?: boolean
  disabled?: boolean
}) {
  const id = useId()
  const upload = useUpload({ purpose, public: isPublic, onUploaded: onChange })
  const { current } = upload
  const row = "rounded-lg border p-2.5"
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      {current ? (
        <UploadRow
          className={row}
          name={current.file.name}
          size={current.file.size}
          mime={current.file.type}
          file={current.file}
          status={current.error ? "failed" : "uploading"}
          progress={current.progress}
          error={current.error}
          onRetry={upload.retry}
          onRemove={upload.cancel}
        />
      ) : value ? (
        <UploadRow
          className={row}
          name={value.name}
          size={value.size}
          mime={value.mime}
          src={value.mime.startsWith("image/") ? value.url : undefined}
          status="done"
          onRemove={disabled ? undefined : () => onChange(undefined)}
        />
      ) : (
        <Dropzone
          id={id}
          compact
          purpose={purpose}
          disabled={disabled}
          invalid={!!error}
          onFiles={([file]) => file && upload.start(file)}
        />
      )}
    </FieldShell>
  )
}
