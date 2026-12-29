import type { Locale } from "@app/i18n"
import { Button } from "@app/ui/components/button"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { PageHeader } from "@/components/page-header"
import { PostCard, PostGrid } from "@/components/post-card"
import { Link } from "@/i18n/routing"
import { pageMetadata } from "@/lib/metadata"
import { getSite, publicApi } from "@/lib/server"

export async function generateMetadata({ params }: PageProps<"/[locale]/blog">): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: "blog" })
  return pageMetadata({ locale, path: "/blog", title: t("title"), description: t("description") })
}

/** Leaves out the defaults, so every list has one address */
const listHref = (category?: string, page = 1) => ({
  pathname: "/blog",
  query: { ...(category && { category }), ...(page > 1 && { page }) },
})

export default async function BlogPage({ params, searchParams }: PageProps<"/[locale]/blog">) {
  const locale = (await params).locale as Locale
  setRequestLocale(locale)
  const search = await searchParams
  const page = Math.max(1, Math.trunc(Number(search.page)) || 1)
  const category = typeof search.category === "string" ? search.category.slice(0, 40) : undefined
  const [t, { items, total }, categories, { settings }] = await Promise.all([
    getTranslations("blog"),
    publicApi.posts.list({ locale, page, category }),
    publicApi.posts.categories({ locale }),
    getSite(),
  ])
  const pages = Math.ceil(total / (settings["posts.pageSize"] ?? 10))
  const [first, ...rest] = items
  // Only the very newest post is featured. Inside a category or further back, all posts are equal
  const featured = !category && page === 1 ? first : undefined
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-16 sm:px-6 sm:py-20">
      <PageHeader title={t("title")} description={t("description")}>
        {categories.length > 0 && (
          <nav aria-label={t("categories")} className="flex flex-wrap gap-2 pt-2 text-sm">
            {[undefined, ...categories.map((c) => c.name)].map((name) => (
              <Link
                key={name ?? ""}
                href={listHref(name)}
                aria-current={name === category ? "page" : undefined}
                className="rounded-full border px-3 py-1 hover:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
              >
                {name ?? t("all")}
              </Link>
            ))}
          </nav>
        )}
      </PageHeader>
      {!first && (
        <div className="flex flex-col items-start gap-4 border-t pt-8 text-muted-foreground">
          <p>{t(category ? "emptyCategory" : "empty")}</p>
          {(category || page > 1) && (
            <Link href="/blog" className="text-link underline underline-offset-4">
              {t("showAll")}
            </Link>
          )}
        </div>
      )}
      {featured && <PostCard post={featured} featured />}
      <PostGrid posts={featured ? rest : items} />
      {pages > 1 && (
        <nav aria-label={t("pages")} className="flex items-center justify-between gap-4 border-t pt-6">
          {page > 1 ? (
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={listHref(category, page - 1)} />}
            >
              {t("newer")}
            </Button>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground tabular-nums">
            {page} / {pages}
          </span>
          {page < pages ? (
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={listHref(category, page + 1)} />}
            >
              {t("older")}
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  )
}
