import "../globals.css"
import { siteAppearance } from "@app/ui/theme/config"
import { ThemeScript } from "@app/ui/theme/script"
import type { Metadata } from "next"
import { hasLocale, NextIntlClientProvider } from "next-intl"
import { setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import { Providers } from "@/components/providers"
import { routing } from "@/i18n/routing"
import { getSite, siteUrl } from "@/lib/server"

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }))

export async function generateMetadata(): Promise<Metadata> {
  const { name, description, settings } = await getSite()
  return {
    metadataBase: new URL(siteUrl),
    title: { default: name, template: `%s · ${name}` },
    description,
    icons: settings["site.favicon"] || "/favicon.svg",
    // Crawlers must be able to open pages to see this, so robots.txt keeps allowing them
    ...(settings["seo.indexing"] === false && { robots: { index: false } }),
    openGraph: { siteName: name },
  }
}

export default async function Layout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)
  const appearance = siteAppearance((await getSite()).settings)
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <ThemeScript site={appearance} />
      </head>
      <body>
        <NextIntlClientProvider>
          <Providers site={appearance}>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
