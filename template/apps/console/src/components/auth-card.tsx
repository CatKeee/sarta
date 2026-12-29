import { SiteMark } from "@app/ui/blocks/site-mark"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@app/ui/components/card"
import { useEffect, type ReactNode } from "react"
import { useSite } from "@/lib/session"
import { Preferences } from "./preferences.tsx"

/** Sign-in, two-factor and first-time setup. Based on the shadcn login-01 block */
export function AuthCard({
  title,
  description,
  footer,
  children,
}: {
  title: string
  description?: ReactNode
  footer?: ReactNode
  children: ReactNode
}) {
  const site = useSite()
  useEffect(() => {
    document.title = `${title} · ${site.name}`
  }, [title, site.name])
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-sidebar p-6 py-16 md:p-10 md:py-16">
      <div className="absolute top-3 right-3">
        <Preferences />
      </div>
      <main className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex min-w-0 items-center justify-center gap-2.5 font-semibold">
          <SiteMark name={site.name} logo={site.logo} logoDark={site.logoDark} />
          <span className="truncate">{site.name}</span>
        </div>
        <Card className="[--card-spacing:--spacing(6)]">
          <CardHeader>
            <CardTitle className="text-lg">
              <h1 className="text-balance">{title}</h1>
            </CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
        {footer && <p className="text-center text-sm text-balance text-muted-foreground">{footer}</p>}
      </main>
    </div>
  )
}
