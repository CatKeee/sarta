import { uploadPurposes, type UploadPurpose } from "@app/contract/modules/files"
import { cn } from "@app/ui/lib/utils"
import { useQuery } from "@tanstack/react-query"
import { UploadIcon } from "lucide-react"
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react"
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

/** Large area to drop files on or click */
export function Dropzone({
  purpose,
  multiple,
  onFiles,
  children,
}: {
  purpose?: UploadPurpose
  multiple?: boolean
  onFiles: (files: File[]) => void
  children?: ReactNode
}) {
  const t = useTranslations("common.drop")
  const hint = useUploadHint(purpose)
  const input = useRef<HTMLInputElement>(null)
  const drop = useDrop((files) => onFiles(multiple ? files : files.slice(0, 1)))
  // Files dropped next to the area would replace the console with the file
  useEffect(() => {
    const stop = (e: globalThis.DragEvent) => e.preventDefault()
    window.addEventListener("dragover", stop)
    window.addEventListener("drop", stop)
    return () => {
      window.removeEventListener("dragover", stop)
      window.removeEventListener("drop", stop)
    }
  }, [])
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        multiple={multiple}
        accept={acceptOf(purpose)}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ""
          if (files.length) onFiles(files)
        }}
      />
      <button
        type="button"
        {...drop.props}
        onClick={() => input.current?.click()}
        className={cn(
          "flex w-full flex-col items-center gap-1 rounded-lg border border-dashed p-6 text-center text-sm outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          drop.over && "border-primary bg-muted",
        )}
      >
        <UploadIcon className="mb-1 size-5 text-muted-foreground" />
        {children ?? t("title")}
        <span className="text-xs text-muted-foreground">{hint}</span>
      </button>
    </>
  )
}
