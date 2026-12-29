import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { PageHeader } from "@/components/page-header"
import { pageMetadata } from "@/lib/metadata"

export async function generateMetadata({ params }: PageProps<"/[locale]/features">): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: "features" })
  return pageMetadata({ locale, path: "/features", title: t("title"), description: t("description") })
}

/** Texts are features.areas.<key>.items.<item> in i18n */
const areas = [
  { key: "console", items: ["workbench", "roles", "settings", "audit"] },
  // #if posts
  { key: "content", items: ["schedule", "categories", "covers", "languages"] },
  // #endif
  // #if users
  { key: "users", items: ["signup", "oauth", "workspace", "manage"] },
  // #endif
  // #if ai
  { key: "ai", items: ["models", "fallback", "kinds", "keys"] },
  // #endif
  // #if releases
  { key: "desktop", items: ["releases", "updates"] },
  // #endif
  { key: "operations", items: ["deploy", "monitor", "jobs", "files"] },
] as const

export default async function FeaturesPage({ params }: PageProps<"/[locale]/features">) {
  setRequestLocale((await params).locale as Locale)
  const t = await getTranslations("features")
  return (
    <div className="mx-auto flex max-w-6xl flex-col px-4 py-16 sm:px-6 sm:py-20">
      <PageHeader title={t("title")} description={t("description")}>
        <nav aria-label={t("title")} className="flex flex-wrap gap-2 pt-2 text-sm">
          {areas.map(({ key }) => (
            <a key={key} href={`#${key}`} className="rounded-full border px-3 py-1 hover:bg-muted">
              {t(`areas.${key}.title`)}
            </a>
          ))}
        </nav>
      </PageHeader>
      <div className="mt-14 flex flex-col">
        {areas.map(({ key, items }) => (
          <section
            key={key}
            id={key}
            className="grid scroll-mt-14 gap-8 border-t py-12 lg:grid-cols-[1fr_2fr] lg:gap-12"
          >
            <div className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold text-balance">{t(`areas.${key}.title`)}</h2>
              <p className="max-w-sm text-pretty text-muted-foreground">{t(`areas.${key}.intro`)}</p>
            </div>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {items.map((item) => (
                <div key={item} className="flex flex-col gap-1.5">
                  <dt className="font-medium">{t(`areas.${key}.items.${item}.title` as never)}</dt>
                  <dd className="leading-7 text-pretty text-muted-foreground">
                    {t(`areas.${key}.items.${item}.body` as never)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  )
}
