import type { ApiOutputs } from "@app/contract"
import { cn } from "@app/ui/lib/utils"
import { useFormatter, useTranslations } from "next-intl"
import { Link } from "@/i18n/routing"

export type PostSummary = ApiOutputs["public"]["posts"]["list"]["items"][number]

/** Posts without a cover get a panel with their category, so a grid stays even */
export function PostCover({ post }: { post: Pick<PostSummary, "coverUrl" | "category"> }) {
  const t = useTranslations("blog")
  if (post.coverUrl)
    return (
      <img
        src={post.coverUrl}
        alt=""
        loading="lazy"
        className="aspect-video w-full rounded-xl border bg-muted object-cover"
      />
    )
  return (
    <div
      aria-hidden
      className="@container flex aspect-video w-full items-end overflow-hidden rounded-xl border bg-muted"
    >
      <span className="line-clamp-2 p-[6cqw] text-[11cqw] leading-tight font-semibold text-foreground/20 select-none">
        {post.category || t("title")}
      </span>
    </div>
  )
}

export function PostMeta({ post }: { post: Pick<PostSummary, "publishedAt" | "category"> }) {
  const f = useFormatter()
  return (
    <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
      {post.category && <span className="text-foreground">{post.category}</span>}
      {post.publishedAt && (
        <time dateTime={post.publishedAt.toISOString()}>
          {f.dateTime(post.publishedAt, { dateStyle: "medium" })}
        </time>
      )}
    </p>
  )
}

/** featured: the newest post at the top of the blog, with the cover beside the text */
export function PostCard({
  post,
  featured,
  heading: Heading = "h2",
}: {
  post: PostSummary
  featured?: boolean
  heading?: "h2" | "h3"
}) {
  return (
    <article className="h-full">
      <Link
        href={`/blog/${post.slug}`}
        className={cn(
          "group flex h-full flex-col gap-4 rounded-xl outline-offset-4",
          featured && "md:grid md:grid-cols-[1.4fr_1fr] md:items-center md:gap-10",
        )}
      >
        <PostCover post={post} />
        <div className={cn("flex flex-col gap-2", featured && "md:gap-3")}>
          <PostMeta post={post} />
          <Heading
            className={cn(
              "line-clamp-3 font-semibold text-balance underline-offset-4 group-hover:underline",
              featured ? "text-2xl leading-snug sm:text-3xl sm:leading-snug" : "text-lg leading-snug",
            )}
          >
            {post.title}
          </Heading>
          {post.summary && (
            <p
              className={cn("text-pretty text-muted-foreground", featured ? "line-clamp-4" : "line-clamp-2")}
            >
              {post.summary}
            </p>
          )}
        </div>
      </Link>
    </article>
  )
}

export const PostGrid = ({ posts, heading }: { posts: PostSummary[]; heading?: "h2" | "h3" }) => (
  <ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
    {posts.map((post) => (
      <li key={post.id}>
        <PostCard post={post} heading={heading} />
      </li>
    ))}
  </ul>
)
