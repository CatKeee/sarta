import { errorCode } from "@app/contract/client"
import { ScrollPane } from "@app/ui/blocks/scroll-pane"
import { Button } from "@app/ui/components/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@app/ui/components/empty"
import { Popover, PopoverContent, PopoverTrigger } from "@app/ui/components/popover"
import { SidebarTrigger } from "@app/ui/components/sidebar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@app/ui/components/tabs"
import { cn } from "@app/ui/lib/utils"
import { Link, type LinkProps } from "@tanstack/react-router"
import { ChevronLeftIcon, InfoIcon } from "lucide-react"
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react"
import { useTranslations } from "use-intl"
import { errorText } from "@/lib/i18n"
import { useSite } from "@/lib/session"

export interface PageTabsProps<T extends string> {
  value: T
  onChange: (value: T) => void
  /** badge is shown after the label, e.g. an unsaved marker */
  items: { value: T; label: string; badge?: ReactNode }[]
}

/**
 * Frame of every page. It fills the window and never scrolls itself: the header stays, what's below decides.
 * The header is just the title; a list's own buttons, such as "New", go in its FilterBar.
 *   List pages:  <FilterBar/> <DataTable/>, which scrolls its rows and keeps pagination at the bottom
 *   Other pages: <PageBody/>, plus a <PageFooter/> for buttons that should stay in reach
 * With `tabs`, put each tab's content in a <PageTab value>, laid out the same way.
 */
export function Page<T extends string>({
  title,
  description,
  actions,
  back,
  tabs,
  headless,
  children,
}: {
  title: string
  /** Shown when the info button next to the title is pressed */
  description?: ReactNode
  /** Buttons for the whole page, such as "Publish" in an editor */
  actions?: ReactNode
  /** For detail pages: the list to go back to */
  back?: LinkProps["to"]
  /** Keep the current tab in ?tab= */
  tabs?: PageTabsProps<T>
  /** No visible header on wide screens, for a page that introduces itself. Phones still need it for the menu button */
  headless?: boolean
  children: ReactNode
}) {
  const t = useTranslations("common")
  const { name } = useSite()
  useEffect(() => {
    document.title = `${title} · ${name}`
  }, [title, name])
  const header = (
    <header className={cn("shrink-0 border-b", headless && "md:sr-only")}>
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-4 gap-y-2 px-4",
          tabs ? "min-h-11 pt-2" : "min-h-13 py-2",
        )}
      >
        <div className="flex min-w-48 flex-1 items-center gap-2">
          <SidebarTrigger className="-ml-1.5 md:hidden" />
          {back && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("back")}
              nativeButton={false}
              render={<Link to={back} />}
            >
              <ChevronLeftIcon />
            </Button>
          )}
          <h1 className="truncate text-xl">{title}</h1>
          {description && (
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="-ml-1 text-muted-foreground"
                    aria-label={t("about")}
                  />
                }
              >
                <InfoIcon />
              </PopoverTrigger>
              <PopoverContent align="start" className="text-sm">
                {description}
              </PopoverContent>
            </Popover>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {tabs && <TabBar {...tabs} />}
    </header>
  )
  const frame = "flex h-full min-h-0 min-w-0 flex-col gap-0"
  return tabs ? (
    <Tabs value={tabs.value} onValueChange={(next) => tabs.onChange(next as T)} className={frame}>
      {header}
      {children}
    </Tabs>
  ) : (
    <div className={frame}>
      {header}
      {children}
    </div>
  )
}

/** Sits on the header's bottom border and scrolls sideways when there are many */
function TabBar<T extends string>({ value, items }: PageTabsProps<T>) {
  const scroller = useRef<HTMLDivElement>(null)
  // When a link opens a tab further along, scroll it into view
  useEffect(() => {
    scroller.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [value])
  return (
    <div ref={scroller} className="-mb-px overflow-x-auto px-4 [scrollbar-width:none]">
      <TabsList variant="line" className="gap-4 px-0">
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className="flex-none px-0 group-data-horizontal/tabs:after:bottom-[-3px]"
          >
            {item.label}
            {item.badge}
          </TabsTrigger>
        ))}
      </TabsList>
    </div>
  )
}

export const PageTab = ({ className, ...props }: ComponentProps<typeof TabsContent>) => (
  <TabsContent className={cn("flex min-h-0 flex-col data-hidden:hidden", className)} {...props} />
)

/** Scrolling content. narrow: for forms and text, which are hard to read across a wide screen */
export function PageBody({
  narrow,
  className,
  children,
}: {
  narrow?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <ScrollPane contentClassName={cn("gap-6 p-4", narrow && "max-w-2xl", className)}>{children}</ScrollPane>
  )
}

/** Stays at the bottom: pagination, or the save button of a long form */
export const PageFooter = ({ className, ...props }: ComponentProps<"footer">) => (
  <footer
    className={cn("flex min-h-12 shrink-0 items-center gap-3 border-t px-4 py-2 text-sm", className)}
    {...props}
  />
)

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const t = useTranslations("common")
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{t("loadFailed")}</EmptyTitle>
        <EmptyDescription>{errorText(errorCode(error))}</EmptyDescription>
      </EmptyHeader>
      {retry && (
        <EmptyContent>
          <Button variant="outline" onClick={retry}>
            {t("retry")}
          </Button>
        </EmptyContent>
      )}
    </Empty>
  )
}
