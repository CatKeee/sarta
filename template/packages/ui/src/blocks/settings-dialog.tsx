"use client"

import { Tabs } from "@base-ui/react/tabs"
import { Dialog, DialogContent, DialogTitle } from "@app/ui/components/dialog"
import { useIsMobile } from "@app/ui/hooks/use-mobile"
import type { ReactNode } from "react"

export interface SettingsSection {
  key: string
  label: string
  icon: ReactNode
  content: ReactNode
}
export interface SettingsSectionGroup {
  label: string
  items: SettingsSection[]
}

/** Settings dialog: grouped menu on the left, content on the right; on phones the menu becomes a row at the top */
export function SettingsDialog({
  title,
  groups,
  section,
  onSectionChange,
  onClose,
}: {
  title: string
  groups: SettingsSectionGroup[]
  /** The open section; undefined means closed */
  section: string | undefined
  onSectionChange: (key: string) => void
  onClose: () => void
}) {
  const mobile = useIsMobile()
  return (
    <Dialog open={section !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="block h-[min(34rem,85dvh)] overflow-hidden p-0 sm:max-w-3xl">
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <Tabs.Root
          value={section ?? null}
          onValueChange={(key) => onSectionChange(key as string)}
          orientation={mobile ? "horizontal" : "vertical"}
          className="flex h-full flex-col md:flex-row"
        >
          {/* Leaves room for the close button on phones */}
          <div className="shrink-0 border-b bg-sidebar pr-11 text-sidebar-foreground md:w-52 md:border-r md:border-b-0 md:pr-0">
            <Tabs.List
              aria-label={title}
              className="flex gap-1 overflow-x-auto p-2 md:h-full md:flex-col md:gap-4 md:overflow-y-auto md:p-3"
            >
              {groups.map((group) => (
                <div key={group.label} role="presentation" className="flex gap-1 md:flex-col">
                  <span className="hidden px-2 py-1 text-xs text-muted-foreground md:block">
                    {group.label}
                  </span>
                  {group.items.map((item) => (
                    <Tabs.Tab
                      key={item.key}
                      value={item.key}
                      className="flex h-8 shrink-0 items-center gap-2 rounded-md px-2 whitespace-nowrap outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0"
                    >
                      {item.icon}
                      {item.label}
                    </Tabs.Tab>
                  ))}
                </div>
              ))}
            </Tabs.List>
          </div>
          {groups
            .flatMap((group) => group.items)
            .map((item) => (
              <Tabs.Panel
                key={item.key}
                value={item.key}
                className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 outline-none md:px-6"
              >
                <h2 className="shrink-0 pr-8 text-base font-medium">{item.label}</h2>
                {item.content}
              </Tabs.Panel>
            ))}
        </Tabs.Root>
      </DialogContent>
    </Dialog>
  )
}

/** Container for setting rows, with dividers between them */
export const settingRows = "flex shrink-0 flex-col gap-0 divide-y rounded-lg bg-muted/50 px-4 *:py-3"

/** One setting: name and description on the left, control on the right */
export function SettingRow({
  title,
  description,
  children,
}: {
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm">{title}</span>
        {description && <span className="text-xs break-words text-muted-foreground">{description}</span>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}
