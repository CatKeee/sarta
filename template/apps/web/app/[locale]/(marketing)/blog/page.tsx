import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { PostList } from "@/components/post-list"
import { Link } from "@/i18n/routing"
import { pageMetadata } from "@/lib/metadata"
import { getSite, publicApi } from "@/lib/server"

export async function generateMetadata({ params }: PageProps<"/[locale]/blog">): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: "blog" })
  return pageMetadata({ locale, path: "/blog", title: t("title"), description: t("description") })
}

export default async function BlogPage({ params, searchParams }: PageProps<"/[locale]/blog">) {
  const locale = (await params).locale as Locale
  setRequestLocale(locale)
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1)
  const [t, { items, total }, { settings }] = await Promise.all([
    getTranslations("blog"),
    publicApi.posts.list({ locale, page }),
    getSite(),
  ])
  const pages = Math.ceil(total / (settings["posts.pageSize"] ?? 10))
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-16 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </header>
      {items.length ? <PostList posts={items} /> : <p className="text-muted-foreground">{t("empty")}</p>}
      {pages > 1 && (
        <nav className="flex justify-between text-link">
          {page > 1 ? <Link href={`/blog?page=${page - 1}`}>{t("newer")}</Link> : <span />}
          {page < pages && <Link href={`/blog?page=${page + 1}`}>{t("older")}</Link>}
        </nav>
      )}
    </div>
  )
}
