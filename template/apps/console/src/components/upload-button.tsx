import type { UploadedFile, UploadPurpose } from "@app/contract/modules/files"
import { Button } from "@app/ui/components/button"
import { Spinner } from "@app/ui/components/spinner"
import { useMutation } from "@tanstack/react-query"
import { UploadIcon } from "lucide-react"
import { useRef, useState } from "react"
import { useTranslations } from "use-intl"
import { uploadFile } from "@/lib/upload"
import { acceptOf } from "./dropzone.tsx"

/** Uploads one file at once and shows how far it is. For several files see useUploads, for images ImageField */
export function UploadButton({
  label,
  purpose,
  public: isPublic,
  onUploaded,
}: {
  label: string
  purpose?: UploadPurpose
  public?: boolean
  onUploaded: (file: UploadedFile) => void
}) {
  const t = useTranslations("common")
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState(0)
  const upload = useMutation({
    mutationFn: (file: File) => uploadFile(file, { purpose, public: isPublic, onProgress: setProgress }),
    onSuccess: onUploaded,
  })
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        accept={acceptOf(purpose)}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          setProgress(0)
          if (file) upload.mutate(file)
        }}
      />
      <Button
        type="button"
        variant="outline"
        disabled={upload.isPending}
        onClick={() => input.current?.click()}
      >
        {upload.isPending ? <Spinner /> : <UploadIcon />}
        {upload.isPending ? `${t("uploading")} ${Math.round(progress * 100)}%` : label}
      </Button>
    </>
  )
}
