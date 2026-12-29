import type { MetadataRoute } from "next"
import { getPathname, routing } from "@/i18n/routing"
// #if docs-embedded
import { source } from "@/lib/docs"
// #endif
// #if posts
import { publicApi } from "@/lib/server"
// #endif
import { siteUrl } from "@/lib/server"

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entry = (href: string) =>
    routing.locales.map((locale) => ({ url: siteUrl + getPathname({ locale, href }) }))
  const pages: MetadataRoute.Sitemap = [
    ...entry("/"),
    ...entry("/features"),
    ...entry("/about"),
    // #if posts
    ...entry("/blog"),
    // #endif
    // #if releases
    ...entry("/download"),
    // #endif
  ]
  // #if docs-embedded
  pages.push(...routing.locales.flatMap((l) => source.getPages(l).map((p) => ({ url: siteUrl + p.url }))))
  // #endif
  // #if posts
  for (const locale of routing.locales) {
    for (let page = 1, seen = 0; page <= 100; page++) {
      const { items, total } = await publicApi.posts
        .list({ locale, page })
        .catch(() => ({ items: [], total: 0 }))
      pages.push(
        ...items.map((p) => ({
          url: siteUrl + getPathname({ locale, href: `/blog/${p.slug}` }),
          lastModified: p.updatedAt,
        })),
      )
      seen += items.length
      if (!items.length || seen >= total) break
    }
  }
  // #endif
  return pages
}
