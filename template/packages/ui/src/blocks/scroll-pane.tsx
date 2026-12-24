import { ScrollBar } from "@app/ui/components/scroll-area"
import { cn } from "@app/ui/lib/utils"
import { ScrollArea } from "@base-ui/react/scroll-area"
import type { ReactNode } from "react"

const bar =
  "z-10 opacity-0 transition-opacity delay-500 data-hovering:opacity-100 data-hovering:delay-0 data-scrolling:opacity-100 data-scrolling:delay-0"

/**
 * The part of a page that scrolls, in both directions. Its scrollbars float above the content and only show while in use,
 * so what's inside lines up with what's above it. Don't nest another scrolling element around a table: its header would stop sticking.
 */
export function ScrollPane({
  busy,
  className,
  contentClassName,
  children,
}: {
  busy?: boolean
  className?: string
  contentClassName?: string
  children: ReactNode
}) {
  return (
    <ScrollArea.Root aria-busy={busy} className={cn("relative min-h-0 flex-1", className)}>
      <ScrollArea.Viewport
        // The console's router finds it by this name to scroll new pages to the top
        data-slot="scroll-pane"
        className="isolate size-full overscroll-y-contain outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        {/* Only tables may be wider than the pane. Anything else has to fit */}
        <ScrollArea.Content
          className={cn("flex min-h-full min-w-0! flex-col has-[table]:min-w-fit!", contentClassName)}
        >
          {children}
        </ScrollArea.Content>
      </ScrollArea.Viewport>
      <ScrollBar className={bar} />
      <ScrollBar orientation="horizontal" className={bar} />
      <ScrollArea.Corner />
    </ScrollArea.Root>
  )
}
