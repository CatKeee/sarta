import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { Logo } from "@/components/logo"
import { WorkspaceShell } from "@/components/workspace-shell"
import { redirect } from "@/i18n/routing"
import { getUser } from "@/lib/server"

export const metadata: Metadata = { robots: { index: false } }

/** Workspace: every page requires signing in */
export default async function WorkspaceLayout({ children, params }: LayoutProps<"/[locale]/app">) {
  const locale = (await params).locale as Locale
  const user = await getUser()
  if (!user) return redirect({ href: "/login", locale })
  return (
    <WorkspaceShell logo={<Logo />} user={{ name: user.name, email: user.email }}>
      {children}
    </WorkspaceShell>
  )
}
