import { TextareaField } from "@app/ui/blocks/fields"
import { Button } from "@app/ui/components/button"
import { cn } from "@app/ui/lib/utils"
import { useMutation } from "@tanstack/react-query"
import { ImagePlusIcon } from "lucide-react"
import { useEffect, useRef, type ComponentProps } from "react"
import { useTranslations } from "use-intl"
import { useCan } from "@/lib/session"
import { uploadFile } from "@/lib/upload"
import { pastedFiles, useDrop, useFilePicker } from "./dropzone.tsx"

/** Text area for Markdown. Pictures can be pasted, dropped or chosen; they are uploaded and inserted at the cursor */
export function MarkdownField({
  value,
  onChange,
  disabled,
  className,
  ...props
}: ComponentProps<typeof TextareaField>) {
  const t = useTranslations("common")
  const allowed = useCan()("file:create") && !disabled
  const box = useRef<HTMLDivElement>(null)
  /** Uploads finish later, by which time more may have been written */
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])
  const change = (next: string) => {
    latest.current = next
    onChange(next)
  }
  const upload = useMutation({
    mutationFn: async ({ file, mark }: { file: File; mark: string }) => {
      try {
        const { url } = await uploadFile(file, { purpose: "image" })
        change(latest.current.replace(mark, () => `![${alt(file)}](${url})`))
      } catch (error) {
        change(latest.current.replace(mark, ""))
        throw error
      }
    },
  })
  const insert = (files: File[]) => {
    const area = box.current?.querySelector("textarea")
    let at = area?.selectionStart ?? latest.current.length
    for (const file of files) {
      const mark = `![${t("uploading")} ${alt(file)} ${crypto.randomUUID().slice(0, 4)}…]()`
      const before = latest.current.slice(0, at)
      const text = `${before && !before.endsWith("\n") ? "\n" : ""}${mark}\n`
      change(before + text + latest.current.slice(at))
      at += text.length
      upload.mutate({ file, mark })
    }
  }
  const picker = useFilePicker({ purpose: "image", multiple: true, onFiles: insert })
  const drop = useDrop(insert, !allowed)
  return (
    <div
      ref={box}
      {...drop.props}
      onPaste={(e) => {
        const files = pastedFiles(e)
        // Spreadsheets and documents put a picture of the text next to the text itself
        if (!allowed || !files.length || e.clipboardData.types.includes("text/plain")) return
        e.preventDefault()
        insert(files)
      }}
      className="flex flex-col items-start gap-2"
    >
      <TextareaField
        {...props}
        disabled={disabled}
        value={value}
        onChange={change}
        className={cn(className, drop.over && "border-primary ring-3 ring-ring/50")}
      />
      {allowed && (
        <>
          {picker.input}
          <Button type="button" variant="outline" size="sm" onClick={picker.open}>
            <ImagePlusIcon />
            {t("image.insert")}
          </Button>
        </>
      )}
    </div>
  )
}

/** The file's name without its extension, safe inside [] */
const alt = (file: File) => file.name.replace(/\.\w+$/, "").replace(/[[\]\\]/g, "")
