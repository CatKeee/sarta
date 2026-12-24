import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import { cache } from "react"
import { Markdown } from "@/components/markdown"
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

export default async function PostPage({ params }: PageProps<"/[locale]/blog/[slug]">) {
  const { locale, slug } = await params
  setRequestLocale(locale as Locale)
  const [post, t, f] = await Promise.all([getPost(slug, locale), getTranslations("blog"), getFormatter()])
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-16 sm:px-6">
      <Link href="/blog" className="text-sm text-muted-foreground hover:text-foreground">
        {t("back")}
      </Link>
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold text-balance">{post.title}</h1>
        {post.publishedAt && (
          <time dateTime={post.publishedAt.toISOString()} className="text-sm text-muted-foreground">
            {f.dateTime(post.publishedAt, { dateStyle: "long" })}
          </time>
        )}
      </header>
      {post.coverUrl && (
        <img src={post.coverUrl} alt="" className="aspect-video w-full rounded-xl border object-cover" />
      )}
      <Markdown className="article">{post.content}</Markdown>
    </article>
  )
}
