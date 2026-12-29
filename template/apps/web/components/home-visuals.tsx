import { cn } from "@app/ui/lib/utils"
import { CheckIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"

/**
 * Small pictures of the product, drawn with theme colors so they follow the palette and dark mode.
 * They are decoration: the text next to them says the same, so screen readers skip them.
 */
const Tag = ({ strong, children }: { strong?: boolean; children: ReactNode }) => (
  <span
    className={cn(
      "shrink-0 rounded-full border px-2 py-0.5 text-xs whitespace-nowrap",
      strong ? "border-transparent bg-primary text-primary-foreground" : "text-muted-foreground",
    )}
  >
    {children}
  </span>
)

export function ConsolePreview() {
  const t = useTranslations("home.preview")
  const rows = ["first", "second", "third", "fourth"] as const
  const menu = ["workbench", "content", "people", "files", "settings"] as const
  return (
    <div aria-hidden className="flex overflow-hidden rounded-xl border bg-card text-sm select-none">
      <div className="hidden w-48 shrink-0 flex-col gap-1 border-r bg-sidebar p-3 text-sidebar-foreground sm:flex">
        {menu.map((key) => (
          <span
            key={key}
            className={cn(
              "rounded-md px-2.5 py-1.5",
              key === "content" && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
            )}
          >
            {t(`menu.${key}`)}
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b px-4 py-3 sm:px-5">
          <span className="text-base font-medium">{t("menu.content")}</span>
          <span className="rounded-md bg-primary px-3 py-1 text-primary-foreground">{t("create")}</span>
        </div>
        <div className="divide-y px-4 sm:px-5">
          {rows.map((key) => (
            <div key={key} className="flex items-center gap-4 py-3.5">
              <span className="min-w-0 flex-1 truncate font-medium">{t(`rows.${key}.title`)}</span>
              <span className="hidden text-muted-foreground sm:block">{t(`rows.${key}.time`)}</span>
              <Tag strong={key === "second" || key === "third"}>{t(`rows.${key}.status`)}</Tag>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function RolesVisual() {
  const t = useTranslations("home.panels.roles.visual")
  const rows = [
    ["view", true],
    ["edit", true],
    ["publish", false],
    ["staff", false],
  ] as const
  return (
    <div className="flex flex-col gap-3">
      <span className="font-medium">{t("role")}</span>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        {rows.map(([key, on]) => (
          <span key={key} className={cn("flex items-center gap-2", !on && "text-muted-foreground")}>
            <span
              className={cn(
                "grid size-4 shrink-0 place-items-center rounded-sm border",
                on && "border-primary bg-primary text-primary-foreground",
              )}
            >
              {on && <CheckIcon className="size-3" />}
            </span>
            {t(key)}
          </span>
        ))}
      </div>
    </div>
  )
}
// #if posts

export function PublishVisual() {
  const t = useTranslations("home.panels.publish.visual")
  return (
    <ol className="flex flex-col">
      {(["draft", "scheduled", "published"] as const).map((key, i) => (
        <li key={key} className="flex gap-3 not-last:pb-3">
          <span className="flex flex-col items-center gap-1 pt-1.5">
            <span className={cn("size-2 rounded-full border border-primary", i === 2 && "bg-primary")} />
            {i < 2 && <span className="-mb-4 w-px flex-1 bg-border" />}
          </span>
          <span className="flex flex-1 justify-between gap-4">
            <span className="font-medium">{t(`${key}.label`)}</span>
            <span className="text-muted-foreground">{t(`${key}.time`)}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
// #endif
// #if ai

export function AiVisual() {
  const t = useTranslations("home.panels.ai.visual")
  return (
    <div className="flex flex-col gap-3 leading-6">
      <p className="max-w-[85%] self-end rounded-lg bg-secondary px-3 py-1.5 text-secondary-foreground">
        {t("question")}
      </p>
      <p className="max-w-[90%]">{t("answer")}</p>
    </div>
  )
}
// #endif
