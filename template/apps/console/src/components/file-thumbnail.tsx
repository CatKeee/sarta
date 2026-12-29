import { cn } from "@app/ui/lib/utils"
import {
  FileArchiveIcon,
  FileIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FilmIcon,
  ImageIcon,
  MusicIcon,
  type LucideIcon,
} from "lucide-react"
import { useState } from "react"

const icons: [RegExp, LucideIcon][] = [
  [/^image\//, ImageIcon],
  [/^video\//, FilmIcon],
  [/^audio\//, MusicIcon],
  [/zip|tar|compressed|diskimage|msdownload|debian/, FileArchiveIcon],
  [/sheet|excel|csv/, FileSpreadsheetIcon],
  [/pdf|text|document|json/, FileTextIcon],
]

/** The picture itself, or an icon for the type */
export function FileThumbnail({
  mime,
  src,
  className,
}: {
  mime: string
  /** Only for pictures */
  src?: string
  className?: string
}) {
  const [broken, setBroken] = useState<string>()
  if (src && src !== broken)
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setBroken(src)}
        className={cn("size-9 shrink-0 rounded-md border bg-muted object-cover", className)}
      />
    )
  const Icon = icons.find(([pattern]) => pattern.test(mime))?.[1] ?? FileIcon
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-md border bg-muted text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  )
}
