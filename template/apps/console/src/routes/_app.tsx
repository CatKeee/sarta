import { errorCode } from "@app/contract/client"
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"
import { AppShell } from "@/components/app-shell"
import { ErrorState } from "@/components/page"
import { client } from "@/lib/api"
import { meQuery, siteQuery } from "@/lib/session"

/** Pages that require signing in all live under _app/ */
export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(meQuery()),
        context.queryClient.ensureQueryData(siteQuery()),
      ])
    } catch (error) {
      if (errorCode(error) !== "UNAUTHORIZED") throw error
      const { required } = await client.public.system.setupStatus()
      if (required) throw redirect({ to: "/setup" })
      throw redirect({ to: "/login", search: { redirect: location.href } })
    }
  },
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="grid min-h-dvh place-items-center">
      <ErrorState error={error} retry={reset} />
    </div>
  ),
})
