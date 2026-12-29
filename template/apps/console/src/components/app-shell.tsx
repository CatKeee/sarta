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
import { Tooltip, TooltipContent, TooltipTrigger } from "@app/ui/components/tooltip"
import { Link, useRouter, useRouterState } from "@tanstack/react-router"
import type { LucideIcon } from "lucide-react"
import { ChevronsUpDownIcon } from "lucide-react"
import { useEffect, type ReactNode } from "react"
import { useTranslations } from "use-intl"
import { auth } from "@/lib/auth"
import { useCan, useMe, useSite } from "@/lib/session"
import { addVisit } from "@/lib/visits"
import { SettingsDialogProvider, useSettingsDialog } from "./settings-dialog/index.tsx"

/** Menu items live in their own route files (staticData.nav) and are collected automatically; there is no central menu file */
export interface NavItem {
  /** i18n namespace; the menu text is <namespace>.title */
  title: { [K in keyof Messages]: Messages[K] extends { title: string } ? K : never }[keyof Messages]
  group: keyof Messages["nav"]
  order: number
  icon: LucideIcon
  permission?: Permission
  /** The page's main button, offered on the workbench too. Its text is <title>.<label> */
  action?: {
    label: "create" | "upload"
    permission: Permission
    /** Left out: this page with ?create=true, see useCreateLink */
    to?: string
  }
}
declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    nav?: NavItem
  }
}
const groups: NavItem["group"][] = ["overview", "content", "people", "system"]

const menuPages = (router: ReturnType<typeof useRouter>) =>
  Object.values(
    router.routesById as unknown as Record<
      string,
      { fullPath: string; options: { staticData?: { nav?: NavItem } } }
    >,
  ).flatMap(({ fullPath, options }) =>
    options.staticData?.nav ? [{ ...options.staticData.nav, to: fullPath.replace(/(.)\/$/, "$1") }] : [],
  )
/** /posts/new belongs to the menu page /posts */
const belongsTo = (to: string, pathname: string) =>
  pathname === to || (to !== "/" && pathname.startsWith(`${to}/`))

/** Every menu page the signed-in person may open */
export function useNavItems() {
  const router = useRouter()
  const can = useCan()
  return menuPages(router)
    .filter((item) => can(item.permission))
    .sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || a.order - b.order)
}

/** Moving around within a page, or refreshing it, isn't another visit */
function useCountVisits() {
  const router = useRouter()
  const { id } = useMe()
  useEffect(() => {
    const pages = menuPages(router).filter(({ to }) => to !== "/")
    const pageAt = (pathname: string) => pages.find(({ to }) => belongsTo(to, pathname))?.to
    return router.subscribe("onResolved", ({ fromLocation, toLocation }) => {
      const page = pageAt(toLocation.pathname)
      if (page && fromLocation && page !== pageAt(fromLocation.pathname)) addVisit(id, page)
    })
  }, [router, id])
}

function Navigation() {
  const t = useTranslations()
  const { setOpenMobile } = useSidebar()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const items = useNavItems()
  return groups.map((group) => {
    const visible = items.filter((i) => i.group === group)
    if (!visible.length) return null
    return (
      <SidebarGroup key={group}>
        <SidebarGroupLabel>{t(`nav.${group}`)}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {visible.map(({ to, title, icon: Icon }) => {
              const active = belongsTo(to, pathname)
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

/**
 * Logo, name and toggle share one highlighted area. The toggle lies on top of the link instead of inside it,
 * so pressing it never follows the link. Collapsed, there is only room for the logo: hovering it shows the toggle in its place.
 */
function Brand() {
  const t = useTranslations("common")
  const { name, logo, logoDark } = useSite()
  const { open, setOpenMobile } = useSidebar()
  const label = t(open ? "collapseSidebar" : "expandSidebar")
  return (
    <div className="group/brand relative">
      <SidebarMenuButton
        size="lg"
        className="group-hover/brand:bg-sidebar-accent md:pr-11"
        render={<Link to="/" onClick={() => setOpenMobile(false)} />}
      >
        <SiteMark
          name={name}
          logo={logo}
          logoDark={logoDark}
          className="group-data-[collapsible=icon]:m-1 group-data-[collapsible=icon]:size-6 group-data-[collapsible=icon]:text-xs group-data-[collapsible=icon]:group-hover/brand:opacity-0 group-data-[collapsible=icon]:group-has-[[data-sidebar=trigger]:focus-visible]/brand:opacity-0"
        />
        <span className="truncate font-semibold">{name}</span>
      </SidebarMenuButton>
      <Tooltip>
        <TooltipTrigger
          render={
            <SidebarTrigger
              aria-label={label}
              className="absolute inset-y-0 right-2 my-auto text-muted-foreground group-data-[collapsible=icon]:inset-0 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:group-hover/brand:opacity-100 group-data-[collapsible=icon]:focus-visible:opacity-100 hover:bg-sidebar-foreground/10 max-md:hidden"
            />
          }
        />
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  useCountVisits()
  // A file dropped next to an upload area would otherwise replace the console with that file
  useEffect(() => {
    const stop = (e: DragEvent) => e.preventDefault()
    window.addEventListener("dragover", stop)
    window.addEventListener("drop", stop)
    return () => {
      window.removeEventListener("dragover", stop)
      window.removeEventListener("drop", stop)
    }
  }, [])
  return (
    <SettingsDialogProvider>
      <SidebarProvider>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <Brand />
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
