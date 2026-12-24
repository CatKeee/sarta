import type { Locale } from "@app/i18n"
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page"
import defaultMdxComponents, { createRelativeLink } from "fumadocs-ui/mdx"
import type { Metadata } from "next"
import { setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import { source } from "@/lib/docs"
import { pageMetadata } from "@/lib/metadata"

export const generateStaticParams = () => source.generateParams("slug", "locale")

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/docs/[[...slug]]">): Promise<Metadata> {
  const { locale, slug } = await params
  const page = source.getPage(slug, locale)
  if (!page) notFound()
  return pageMetadata({
    locale: locale as Locale,
    path: ["/docs", ...(slug ?? [])].join("/"),
    title: page.data.title,
    description: page.data.description,
  })
}

export default async function Page({ params }: PageProps<"/[locale]/docs/[[...slug]]">) {
  const { locale, slug } = await params
  setRequestLocale(locale as Locale)
  const page = source.getPage(slug, locale)
  if (!page) notFound()
  const { body: MDX, toc } = await page.data.load()
  return (
    <DocsPage toc={toc}>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody>
        <MDX components={{ ...defaultMdxComponents, a: createRelativeLink(source, page) }} />
      </DocsBody>
    </DocsPage>
  )
}
