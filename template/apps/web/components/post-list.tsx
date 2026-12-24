import type { ApiOutputs } from "@app/contract"
import { useFormatter } from "next-intl"
import { Link } from "@/i18n/routing"

export function PostList({ posts }: { posts: ApiOutputs["public"]["posts"]["list"]["items"] }) {
  const f = useFormatter()
  return (
    <ul className="divide-y border-t">
      {posts.map((p) => (
        <li key={p.id}>
          <Link href={`/blog/${p.slug}`} className="group flex flex-col gap-1.5 py-5">
            {p.publishedAt && (
              <time dateTime={p.publishedAt.toISOString()} className="text-sm text-muted-foreground">
                {f.dateTime(p.publishedAt, { dateStyle: "medium" })}
              </time>
            )}
            <span className="text-lg font-medium group-hover:underline">{p.title}</span>
            {p.summary && <span className="max-w-prose text-muted-foreground">{p.summary}</span>}
          </Link>
        </li>
      ))}
    </ul>
  )
}
