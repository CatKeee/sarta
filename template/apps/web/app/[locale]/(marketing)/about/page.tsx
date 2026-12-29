import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { PageHeader } from "@/components/page-header"
import { pageMetadata } from "@/lib/metadata"
import { getSite } from "@/lib/server"

export const revalidate = 60

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const [t, { description }] = await Promise.all([getTranslations({ locale, namespace: "about" }), getSite()])
  return pageMetadata({ locale, path: "/about", title: t("title"), description })
}

const principles = ["ownership", "access", "clarity"] as const

/** Only says what is true of every project. Replace it with who you are and why you built this */
export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  setRequestLocale((await params).locale as Locale)
  const [t, { name, description, settings }] = await Promise.all([getTranslations("about"), getSite()])
  const email = settings["site.contactEmail"]
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-16 sm:px-6 sm:py-20">
      <PageHeader title={t("heading", { name })} description={description} />
      <section className="grid gap-8 border-t pt-12 lg:grid-cols-[1fr_2fr] lg:gap-12">
        <h2 className="text-2xl font-semibold text-balance">{t("principlesTitle")}</h2>
        <dl className="flex flex-col gap-10">
          {principles.map((key) => (
            <div key={key} className="flex flex-col gap-2">
              <dt className="text-lg font-medium">{t(`principles.${key}.title`)}</dt>
              <dd className="max-w-prose leading-7 text-pretty text-muted-foreground">
                {t(`principles.${key}.body`)}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      {email && (
        <section className="grid gap-8 border-t pt-12 lg:grid-cols-[1fr_2fr] lg:gap-12">
          <h2 className="text-2xl font-semibold">{t("contactTitle")}</h2>
          <div className="flex flex-col items-start gap-3">
            <p className="max-w-prose text-pretty text-muted-foreground">{t("contactBody")}</p>
            <a
              href={`mailto:${email}`}
              className="text-xl font-medium text-link underline underline-offset-4 wrap-anywhere"
            >
              {email}
            </a>
          </div>
        </section>
      )}
    </div>
  )
}
