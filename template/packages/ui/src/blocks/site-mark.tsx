import { cn } from "@app/ui/lib/utils"

/** The site's logo from the settings, or the first letter of its name when there is none */
export function SiteMark({
  name,
  logo,
  logoDark,
  className,
}: {
  name: string
  logo?: string
  /** Replaces logo in dark mode */
  logoDark?: string
  className?: string
}) {
  if (!logo && !logoDark)
    return (
      <span
        aria-hidden
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-md bg-primary text-sm font-semibold text-primary-foreground",
          className,
        )}
      >
        {name.slice(0, 1).toUpperCase()}
      </span>
    )
  // The name is always written next to the logo, so the image itself has nothing to add
  const image = (src: string, visibility?: string) => (
    <img src={src} alt="" className={cn("size-8 shrink-0 object-contain", className, visibility)} />
  )
  if (!logo || !logoDark || logo === logoDark) return image(logo || logoDark!)
  return (
    <>
      {image(logo, "dark:hidden")}
      {image(logoDark, "hidden dark:block")}
    </>
  )
}
