import { SiteMark } from "@app/ui/blocks/site-mark"
import { useEffect, type ReactNode } from "react"
import { useSite } from "@/lib/session"
import { Preferences } from "./preferences.tsx"

export function AuthCard({
  title,
  description,
  children,
}: {
  title: string
  description?: ReactNode
  children: ReactNode
}) {
  const site = useSite()
  useEffect(() => {
    document.title = `${title} · ${site.name}`
  }, [title, site.name])
  return (
    <div className="flex min-h-dvh flex-col bg-sidebar">
      <div className="flex justify-end p-3">
        <Preferences />
      </div>
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-4 pb-24">
        <header className="flex flex-col gap-1.5">
          <SiteMark name={site.name} logo={site.logo} logoDark={site.logoDark} className="mb-3 size-10" />
          <h1 className="text-xl font-semibold text-balance">{title}</h1>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </header>
        {children}
      </main>
    </div>
  )
}
