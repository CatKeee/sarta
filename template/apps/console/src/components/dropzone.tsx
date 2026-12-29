import { uploadPurposes, type UploadPurpose } from "@app/contract/modules/files"
import { cn } from "@app/ui/lib/utils"
import { useQuery } from "@tanstack/react-query"
import { UploadIcon } from "lucide-react"
import { useEffect, useRef, useState, type DragEvent } from "react"
import { useTranslations } from "use-intl"
import { useFormat } from "@/lib/format"
import { uploadLimits } from "@/lib/upload"

/** Makes any element accept dropped files: <div {...drop.props} data-over={drop.over}> */
export function useDrop(onFiles: (files: File[]) => void, disabled?: boolean) {
  // Moving onto a child also counts as leaving, so count instead of toggling
  const [depth, setDepth] = useState(0)
  const isFiles = (e: DragEvent) => !disabled && e.dataTransfer.types.includes("Files")
  return {
    over: depth > 0,
    props: {
      onDragEnter: (e: DragEvent) => isFiles(e) && setDepth((d) => d + 1),
      onDragLeave: (e: DragEvent) => isFiles(e) && setDepth((d) => Math.max(0, d - 1)),
      onDragOver: (e: DragEvent) => isFiles(e) && e.preventDefault(),
      onDrop: (e: DragEvent) => {
        if (!isFiles(e)) return
        e.preventDefault()
        e.stopPropagation()
        setDepth(0)
        // Folders come without a usable file
        const files = [...e.dataTransfer.items].flatMap((i) =>
          i.webkitGetAsEntry()?.isDirectory ? [] : (i.getAsFile() ?? []),
        )
        if (files.length) onFiles(files)
      },
    },
  }
}

export const acceptOf = (purpose: UploadPurpose = "file") => uploadPurposes[purpose].accept?.join(",")

/** "PNG, JPEG, up to 10 MB" */
export function useUploadHint(purpose: UploadPurpose = "file") {
  const t = useTranslations("common.drop")
  const f = useFormat()
  const { data } = useQuery(uploadLimits())
  const { accept, maxMb } = uploadPurposes[purpose]
  if (!data) return ""
  const size = f.bytes(Math.min(maxMb ?? Infinity, data.maxMb) * 1024 * 1024)
  if (!accept) return t("limit", { size })
  const types = accept
    .map((m) =>
      m
        .split("/")[1]!
        .replace(/^x-|\+xml$/g, "")
        .toUpperCase(),
    )
    .join(", ")
  return t("types", { types: types.replace("ICON", "ICO"), size })
}

/** Files in the clipboard, such as a screenshot. Empty when text was copied */
export const pastedFiles = (e: { clipboardData: DataTransfer | null }) => [...(e.clipboardData?.files ?? [])]

/** Pasting anywhere on the page */
export function usePaste(onFiles: (files: File[]) => void, disabled?: boolean) {
  const latest = useRef(onFiles)
  useEffect(() => {
    latest.current = onFiles
  })
  useEffect(() => {
    if (disabled) return
    const paste = (e: ClipboardEvent) => {
      const files = pastedFiles(e)
      if (!files.length) return
      e.preventDefault()
      latest.current(files)
    }
    window.addEventListener("paste", paste)
    return () => window.removeEventListener("paste", paste)
  }, [disabled])
}

/** Hidden file input: render `input` and call `open` from any button */
export function useFilePicker({
  purpose,
  multiple,
  onFiles,
}: {
  purpose?: UploadPurpose
  multiple?: boolean
  onFiles: (files: File[]) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  return {
    open: () => ref.current?.click(),
    input: (
      <input
        ref={ref}
        type="file"
        hidden
        multiple={multiple}
        accept={acceptOf(purpose)}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          // Otherwise choosing the same file again wouldn't do anything
          e.target.value = ""
          if (files.length) onFiles(files)
        }}
      />
    ),
  }
}

/** Large area to drop files on or click. compact: one line, for forms and lists that already have files */
export function Dropzone({
  id,
  purpose,
  multiple,
  compact,
  invalid,
  disabled,
  onFiles,
}: {
  id?: string
  purpose?: UploadPurpose
  multiple?: boolean
  compact?: boolean
  invalid?: boolean
  disabled?: boolean
  onFiles: (files: File[]) => void
}) {
  const t = useTranslations("common.drop")
  const hint = useUploadHint(purpose)
  const picker = useFilePicker({ purpose, multiple, onFiles })
  const drop = useDrop((files) => onFiles(multiple ? files : files.slice(0, 1)), disabled)
  return (
    <>
      {picker.input}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-invalid={invalid || undefined}
        {...drop.props}
        onClick={picker.open}
        className={cn(
          "group/drop flex w-full items-center gap-3 rounded-lg border border-dashed border-input text-sm transition-colors outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive",
          compact ? "p-3 text-left" : "flex-col px-6 py-8 text-center",
          drop.over && "border-primary bg-muted",
        )}
      >
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground transition-colors group-hover/drop:text-foreground",
            drop.over && "bg-primary text-primary-foreground",
          )}
        >
          <UploadIcon className="size-4" />
        </span>
        <span className="pointer-events-none flex min-w-0 flex-col gap-0.5">
          <span className="font-medium">{t(drop.over ? "release" : multiple ? "titleMany" : "title")}</span>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </span>
      </button>
    </>
  )
}
