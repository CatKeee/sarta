import type { ApiOutputs } from "@app/contract"
import { Badge } from "@app/ui/components/badge"
import { Button } from "@app/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@app/ui/components/dialog"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useState } from "react"
import { useTranslations } from "use-intl"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { useCan } from "@/lib/session"
import { CardList, WorkbenchCard } from "./card.tsx"

type Announcement = ApiOutputs["admin"]["announcements"]["latest"][number]

/** Everyone sees these. Opening one marks it as read for that person only */
export function AnnouncementsCard() {
  const t = useTranslations("announcements")
  const f = useFormat()
  const can = useCan()
  const [open, setOpen] = useState<Announcement>()
  const query = useQuery(api.admin.announcements.latest.queryOptions())
  const markRead = useMutation(api.admin.announcements.markRead.mutationOptions())
  return (
    <WorkbenchCard
      title={t("title")}
      description={t("latest")}
      action={
        can("announcement:read") && (
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/announcements" />}>
            {t("manage")}
          </Button>
        )
      }
    >
      <CardList query={query} empty={t("empty")}>
        {(items) => (
          <ul className="-mx-1.5 flex flex-col">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 rounded-md px-1.5 py-2 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => {
                    setOpen(item)
                    if (!item.read) markRead.mutate({ id: item.id })
                  }}
                >
                  {item.pinned && <Badge variant="secondary">{t("pinned")}</Badge>}
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  {!item.read && (
                    <span className="size-1.5 shrink-0 rounded-full bg-destructive">
                      <span className="sr-only">{t("unread")}</span>
                    </span>
                  )}
                  <time
                    dateTime={item.createdAt.toISOString()}
                    className="shrink-0 text-xs text-muted-foreground tabular-nums"
                  >
                    {f.day(item.createdAt)}
                  </time>
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardList>
      {open && (
        <Dialog open onOpenChange={() => setOpen(undefined)}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="pr-8 leading-snug">{open.title}</DialogTitle>
              <DialogDescription>
                {open.author} · {f.dateTime(open.createdAt)}
              </DialogDescription>
            </DialogHeader>
            {open.content && (
              <p className="text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">{open.content}</p>
            )}
          </DialogContent>
        </Dialog>
      )}
    </WorkbenchCard>
  )
}
