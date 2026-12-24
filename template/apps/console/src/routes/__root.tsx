import { Button } from "@app/ui/components/button"
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@app/ui/components/empty"
import { Toaster } from "@app/ui/components/sonner"
import { TooltipProvider } from "@app/ui/components/tooltip"
import { siteAppearance } from "@app/ui/theme/config"
import { ThemeProvider } from "@app/ui/theme/provider"
import { useQuery, type QueryClient } from "@tanstack/react-query"
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router"
import { useEffect, useMemo } from "react"
import { useTranslations } from "use-intl"
import { ErrorState } from "@/components/page"
import { siteQuery, useSite } from "@/lib/session"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
  errorComponent: ({ error, reset }) => (
    <div className="grid min-h-dvh place-items-center">
      <ErrorState error={error} retry={reset} />
    </div>
  ),
  notFoundComponent: NotFound,
})

function Root() {
  const { data } = useQuery(siteQuery())
  const site = useMemo(() => siteAppearance(data ?? {}), [data])
  const { favicon } = useSite()
  useEffect(() => {
    document.querySelector<HTMLLinkElement>("link[rel=icon]")!.href = favicon || "/favicon.svg"
  }, [favicon])
  return (
    <ThemeProvider site={site}>
      <TooltipProvider>
        <Outlet />
      </TooltipProvider>
      <Toaster position="top-center" />
    </ThemeProvider>
  )
}

function NotFound() {
  const t = useTranslations("common")
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{t("notFound")}</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" nativeButton={false} render={<Link to="/" />}>
            {t("back")}
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
