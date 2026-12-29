import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import { cache } from "react"
import { Markdown } from "@/components/markdown"
import { PostGrid } from "@/components/post-card"
import { Link } from "@/i18n/routing"
import { pageMetadata } from "@/lib/metadata"
import { publicApi } from "@/lib/server"

const getPost = cache((slug: string, locale: string) =>
  publicApi.posts.bySlug({ slug, locale }).catch((error: { code?: string }) => {
    if (error.code === "NOT_FOUND") notFound()
    throw error
  }),
)

export async function generateMetadata({ params }: PageProps<"/[locale]/blog/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params
  const post = await getPost(slug, locale)
  return pageMetadata({
    locale: locale as Locale,
    path: `/blog/${slug}`,
    title: post.title,
    description: post.summary,
    image: post.coverUrl ?? undefined,
    locales: [locale as Locale],
  })
}

/** Chinese is counted by character, other languages by word */
function readingMinutes(text: string) {
  const han = /\p{Script=Han}/gu
  const characters = text.match(han)?.length ?? 0
  const words = text.replace(han, " ").match(/[\p{L}\p{N}]+/gu)?.length ?? 0
  return Math.max(1, Math.round(characters / 400 + words / 220))
}

/** Same category first, topped up with the newest posts */
async function getMore(post: { id: string; category: string }, locale: string) {
  const none = { items: [] }
  const [same, latest] = await Promise.all([
    post.category ? publicApi.posts.list({ locale, category: post.category }).catch(() => none) : none,
    publicApi.posts.list({ locale }).catch(() => none),
  ])
  const all = new Map([...same.items, ...latest.items].map((p) => [p.id, p]))
  all.delete(post.id)
  return [...all.values()].slice(0, 3)
}

export default async function PostPage({ params }: PageProps<"/[locale]/blog/[slug]">) {
  const { locale, slug } = await params
  setRequestLocale(locale as Locale)
  const [post, t, f] = await Promise.all([getPost(slug, locale), getTranslations("blog"), getFormatter()])
  const more = await getMore(post, locale)
  return (
    <>
      <article className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16">
        <header className="mx-auto flex w-full max-w-2xl flex-col gap-4">
          <nav aria-label={t("title")} className="flex gap-2 text-sm text-muted-foreground">
            <Link href="/blog" className="hover:text-foreground">
              {t("title")}
            </Link>
            {post.category && (
              <>
                <span aria-hidden>/</span>
                <Link
                  href={{ pathname: "/blog", query: { category: post.category } }}
                  className="hover:text-foreground"
                >
                  {post.category}
                </Link>
              </>
            )}
          </nav>
          <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl sm:leading-tight">
            {post.title}
          </h1>
          {post.summary && <p className="text-lg text-pretty text-muted-foreground">{post.summary}</p>}
          <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            {post.publishedAt && (
              <time dateTime={post.publishedAt.toISOString()}>
                {f.dateTime(post.publishedAt, { dateStyle: "long" })}
              </time>
            )}
            <span>{t("readingTime", { minutes: readingMinutes(post.content) })}</span>
          </p>
        </header>
        {post.coverUrl && (
          <img src={post.coverUrl} alt="" className="aspect-video w-full rounded-xl border object-cover" />
        )}
        <Markdown className="article mx-auto w-full max-w-2xl">{post.content}</Markdown>
      </article>
      {more.length > 0 && (
        <section className="border-t">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-16 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-2xl font-semibold">{t("more")}</h2>
              <Link href="/blog" className="text-link underline underline-offset-4">
                {t("showAll")}
              </Link>
            </div>
            <PostGrid posts={more} heading="h3" />
          </div>
        </section>
      )}
    </>
  )
}
