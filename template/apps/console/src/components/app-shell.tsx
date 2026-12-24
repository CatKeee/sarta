import type { Permission } from "@app/contract"
import type { Messages } from "@app/i18n"
import { SiteMark } from "@app/ui/blocks/site-mark"
import { Avatar, AvatarFallback } from "@app/ui/components/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@app/ui/components/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@app/ui/components/sidebar"
import { Link, useRouter, useRouterState } from "@tanstack/react-router"
import type { LucideIcon } from "lucide-react"
import { ChevronsUpDownIcon } from "lucide-react"
import type { ReactNode } from "react"
import { useTranslations } from "use-intl"
import { auth } from "@/lib/auth"
import { useCan, useMe, useSite } from "@/lib/session"
import { SettingsDialogProvider, useSettingsDialog } from "./settings-dialog/index.tsx"

/** Menu items live in their own route files (staticData.nav) and are collected automatically; there is no central menu file */
export interface NavItem {
  /** i18n namespace; the menu text is <namespace>.title */
  title: { [K in keyof Messages]: Messages[K] extends { title: string } ? K : never }[keyof Messages]
  group: keyof Messages["nav"]
  order: number
  icon: LucideIcon
  permission?: Permission
}
declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    nav?: NavItem
  }
}
const groups: NavItem["group"][] = ["overview", "content", "people", "system"]

function Navigation() {
  const t = useTranslations()
  const router = useRouter()
  const can = useCan()
  const { setOpenMobile } = useSidebar()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const items = Object.values(
    router.routesById as unknown as Record<
      string,
      { fullPath: string; options: { staticData?: { nav?: NavItem } } }
    >,
  )
    .flatMap(({ fullPath, options }) =>
      options.staticData?.nav ? [{ ...options.staticData.nav, to: fullPath.replace(/(.)\/$/, "$1") }] : [],
    )
    .filter((item) => can(item.permission))
    .sort((a, b) => a.order - b.order)
  return groups.map((group) => {
    const visible = items.filter((i) => i.group === group)
    if (!visible.length) return null
    return (
      <SidebarGroup key={group}>
        <SidebarGroupLabel>{t(`nav.${group}`)}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {visible.map(({ to, title, icon: Icon }) => {
              const active = to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`)
              const label = t(`${title}.title`)
              return (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton
                    isActive={active}
                    tooltip={label}
                    render={
                      <Link
                        to={to}
                        onClick={() => setOpenMobile(false)}
                        aria-current={active ? "page" : undefined}
                      />
                    }
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    )
  })
}

function AccountMenu() {
  const t = useTranslations()
  const me = useMe()
  const openSettings = useSettingsDialog()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
        <Avatar className="size-8">
          <AvatarFallback>{me.name.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="grid min-w-0 flex-1 text-left leading-tight">
          <span className="truncate text-sm font-medium">{me.name}</span>
          <span className="truncate text-xs text-muted-foreground">{me.email}</span>
        </span>
        <ChevronsUpDownIcon className="ml-auto" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="min-w-52">
        <DropdownMenuItem onClick={() => openSettings()}>{t("profile.title")}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => void auth.signOut().finally(() => location.assign("/login"))}>
          {t("common.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { name, logo, logoDark } = useSite()
  return (
    <SettingsDialogProvider>
      <SidebarProvider>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <div className="flex items-center gap-1 group-data-[collapsible=icon]:flex-col">
              <SidebarMenu className="flex-1">
                <SidebarMenuItem>
                  <SidebarMenuButton size="lg" render={<Link to="/" />}>
                    <SiteMark name={name} logo={logo} logoDark={logoDark} />
                    <span className="truncate font-semibold">{name}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
              <SidebarTrigger className="shrink-0 text-muted-foreground max-md:hidden" />
            </div>
          </SidebarHeader>
          <SidebarContent>
            <Navigation />
          </SidebarContent>
          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <AccountMenu />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        {/* As tall as the window: <Page> decides which part of it scrolls */}
        <SidebarInset className="h-svh min-w-0 overflow-hidden">{children}</SidebarInset>
      </SidebarProvider>
    </SettingsDialogProvider>
  )
}
