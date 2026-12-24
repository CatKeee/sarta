"use client"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@app/ui/components/sidebar"
import { TooltipProvider } from "@app/ui/components/tooltip"
import { HomeIcon, LogOutIcon, SettingsIcon } from "lucide-react"
// #if ai
import { MessageSquareIcon } from "lucide-react"
// #endif
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { Link, usePathname } from "@/i18n/routing"
import { auth } from "@/lib/auth"
import { Preferences } from "./preferences"

/** Workspace menu: add an entry here for each new page */
const nav = [
  { href: "/app", label: "workspace.home", icon: HomeIcon },
  // #if ai
  { href: "/app/chat", label: "chat.title", icon: MessageSquareIcon },
  // #endif
  { href: "/app/settings", label: "account.settings", icon: SettingsIcon },
] as const

export function WorkspaceShell({
  logo,
  user,
  children,
}: {
  logo: ReactNode
  user: { name: string; email: string }
  children: ReactNode
}) {
  const t = useTranslations()
  const pathname = usePathname()
  return (
    <TooltipProvider>
      <SidebarProvider>
        <Sidebar>
          <SidebarHeader className="p-4">{logo}</SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarMenu>
                {nav.map(({ href, label, icon: Icon }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={pathname === href}
                      render={<Link href={href} aria-current={pathname === href ? "page" : undefined} />}
                    >
                      <Icon />
                      <span>{t(label)}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <div className="min-w-0 px-2 text-sm">
              <p className="truncate font-medium">{user.name}</p>
              <p className="truncate text-muted-foreground">{user.email}</p>
            </div>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => void auth.signOut().finally(() => window.location.assign("/"))}
                >
                  <LogOutIcon />
                  <span>{t("common.signOut")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset className="min-w-0">
          <div className="sticky top-0 z-10 flex h-12 shrink-0 items-center justify-between border-b bg-background px-3">
            <SidebarTrigger />
            <Preferences />
          </div>
          {children}
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
