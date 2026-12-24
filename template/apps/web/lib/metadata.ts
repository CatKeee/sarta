import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { getPathname, routing } from "@/i18n/routing"
import { getSite } from "./server"

/** Every public page uses this for its title, canonical URL and language alternates */
export async function pageMetadata({
  locale,
  path,
  title,
  description,
  image,
  locales = routing.locales,
}: {
  locale: Locale
  path: string
  title?: string
  description?: string
  image?: string
  locales?: readonly Locale[]
}): Promise<Metadata> {
  const { settings } = await getSite()
  // Pages without an image of their own share the one from the settings
  const shared = image || settings["seo.shareImage"]
  const url = getPathname({ locale, href: path })
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: Object.fromEntries(locales.map((l) => [l, getPathname({ locale: l, href: path })])),
    },
    openGraph: { title, description, url, locale, type: "website", ...(shared && { images: [shared] }) },
    twitter: { card: shared ? "summary_large_image" : "summary" },
  }
}
