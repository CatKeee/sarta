import type { Locale } from "@app/i18n"
// #if users || docs-embedded
import { Button } from "@app/ui/components/button"
// #endif
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
// #if posts
import { PostList } from "@/components/post-list"
// #endif
import { Link } from "@/i18n/routing"
import { pageMetadata } from "@/lib/metadata"
// #if posts
import { publicApi } from "@/lib/server"
// #endif
import { getSite } from "@/lib/server"

export const revalidate = 60

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { name, description } = await getSite()
  const { title: _, ...meta } = await pageMetadata({
    locale: (await params).locale as Locale,
    path: "/",
    title: name,
    description,
  })
  return meta
}

const features = [
  // #if users
  "workspace",
  // #endif
  "console",
  // #if ai
  "ai",
  // #endif
  "themes",
] as const

/** Home page. Every project should rewrite this for its own product */
export default async function Home({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale
  setRequestLocale(locale)
  const t = await getTranslations("home")
  // #if posts
  const posts = await publicApi.posts.list({ locale }).catch(() => ({ items: [], total: 0 }))
  // #endif
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-24 px-4 py-16 sm:px-6 sm:py-24">
      <section className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col items-start gap-6">
          {/* The Chinese title contains zero-width spaces that control where it wraps */}
          <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance break-keep sm:text-5xl sm:leading-tight">
            {t("title")}
          </h1>
          <p className="max-w-prose text-lg text-muted-foreground">{t("description")}</p>
          <div className="flex flex-wrap gap-3">
            {/* #if users */}
            <Button size="lg" nativeButton={false} render={<Link href="/register" />}>
              {t("start")}
            </Button>
            {/* #endif */}
            {/* #if docs-embedded */}
            <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/docs" />}>
              {t("readDocs")}
            </Button>
            {/* #endif */}
          </div>
        </div>
        <div aria-hidden className="overflow-hidden rounded-xl border bg-card">
          <div className="border-b bg-sidebar px-4 py-2.5 text-sm font-medium">{t("preview.title")}</div>
          <div className="flex flex-col gap-4 p-5 text-sm leading-6">
            <p className="max-w-[80%] self-end rounded-lg bg-secondary px-3 py-2">{t("preview.question")}</p>
            <p className="max-w-[90%]">{t("preview.answer")}</p>
          </div>
        </div>
      </section>
      <section className="grid gap-8 lg:grid-cols-[1fr_2fr]">
        <h2 className="text-2xl font-semibold text-balance">{t("featuresTitle")}</h2>
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {features.map((key) => (
            <div key={key} className="flex flex-col gap-1.5 border-t pt-4">
              <dt className="font-medium">{t(`features.${key}.title`)}</dt>
              <dd className="text-muted-foreground">{t(`features.${key}.body`)}</dd>
            </div>
          ))}
        </dl>
      </section>
      {/* #if posts */}
      {posts.items.length > 0 && (
        <section className="grid gap-8 lg:grid-cols-[1fr_2fr]">
          <div className="flex flex-col items-start gap-2">
            <h2 className="text-2xl font-semibold">{t("latest")}</h2>
            <Link href="/blog" className="text-link underline underline-offset-4">
              {t("allPosts")}
            </Link>
          </div>
          <PostList posts={posts.items.slice(0, 3)} />
        </section>
      )}
      {/* #endif */}
    </div>
  )
}
