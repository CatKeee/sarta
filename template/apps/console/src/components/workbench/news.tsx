import type { Permission } from "@app/contract"
import type { NewsKind } from "@app/contract/modules/workbench"
import { useQuery } from "@tanstack/react-query"
import { Link, type LinkProps } from "@tanstack/react-router"
import {
  CircleAlertIcon,
  // #if posts
  NewspaperIcon,
  // #endif
  // #if releases
  PackageIcon,
  // #endif
  // #if users
  UserPlusIcon,
  // #endif
  type LucideIcon,
} from "lucide-react"
import { useTranslations } from "use-intl"
import { api } from "@/lib/api"
import { useAgo, useFormat } from "@/lib/format"
import { useCan } from "@/lib/session"
import { CardList, WorkbenchCard } from "./card.tsx"

/** Where each kind of news leads. Its text is workbench.news.kinds.<kind> */
const kinds: Record<NewsKind, { icon: LucideIcon; permission: Permission; to: LinkProps["to"] }> = {
  jobFailed: { icon: CircleAlertIcon, permission: "job:read", to: "/jobs" },
  // #if users
  userJoined: { icon: UserPlusIcon, permission: "user:read", to: "/users" },
  // #endif
  // #if posts
  postPublished: { icon: NewspaperIcon, permission: "post:read", to: "/posts" },
  // #endif
  // #if releases
  releasePublished: { icon: PackageIcon, permission: "release:read", to: "/releases" },
  // #endif
}

export function NewsCard() {
  const can = useCan()
  // Someone who can't read any of it doesn't need an empty card
  return Object.values(kinds).some((k) => can(k.permission)) ? <News /> : null
}

function News() {
  const t = useTranslations("workbench.news")
  const f = useFormat()
  const ago = useAgo()
  const query = useQuery(api.admin.workbench.news.queryOptions({ refetchInterval: 60_000 }))
  return (
    <WorkbenchCard title={t("title")} description={t("description")}>
      <CardList query={query} empty={t("empty")}>
        {(items) => (
          <ul className="-mx-1.5 flex flex-col">
            {items.map(({ id, kind, title, at }) => {
              const { icon: Icon, to } = kinds[kind]
              return (
                <li key={`${kind}-${id}`}>
                  <Link
                    to={to}
                    className="flex items-center gap-2.5 rounded-md px-1.5 py-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{t(`kinds.${kind}`, { title })}</span>
                    <time
                      dateTime={at.toISOString()}
                      title={f.dateTime(at)}
                      className="shrink-0 text-xs text-muted-foreground"
                    >
                      {ago(at)}
                    </time>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </CardList>
    </WorkbenchCard>
  )
}
