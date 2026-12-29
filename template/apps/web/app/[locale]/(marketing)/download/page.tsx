import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { DownloadList } from "@/components/download-list"
import { Markdown } from "@/components/markdown"
import { PageHeader } from "@/components/page-header"
import { pageMetadata } from "@/lib/metadata"
import { publicApi } from "@/lib/server"

export const revalidate = 60

export async function generateMetadata({ params }: PageProps<"/[locale]/download">): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = await getTranslations({ locale, namespace: "downloads" })
  return pageMetadata({ locale, path: "/download", title: t("title") })
}

export default async function DownloadPage({ params }: PageProps<"/[locale]/download">) {
  setRequestLocale((await params).locale as Locale)
  const [t, release] = await Promise.all([
    getTranslations("downloads"),
    publicApi.releases.latest({}).catch(() => null),
  ])
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-16 sm:px-6 sm:py-20">
      <PageHeader
        title={t("title")}
        description={release ? t("version", { version: release.version }) : t("empty")}
      />
      {release && (
        <DownloadList
          artifacts={release.artifacts.map(({ id, platform, arch, size, url }) => ({
            id,
            platform,
            arch,
            size,
            url,
          }))}
        />
      )}
      {release?.notes && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{t("notes")}</h2>
          <Markdown className="article max-w-2xl">{release.notes}</Markdown>
        </section>
      )}
    </div>
  )
}
