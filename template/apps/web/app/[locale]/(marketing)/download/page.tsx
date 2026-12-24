import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { DownloadList } from "@/components/download-list"
import { Markdown } from "@/components/markdown"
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
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-16 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">
          {release ? t("version", { version: release.version }) : t("empty")}
        </p>
      </header>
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
          <Markdown className="article">{release.notes}</Markdown>
        </section>
      )}
    </div>
  )
}
