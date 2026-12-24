import "../globals.css"
import { brand } from "@app/config/brand"
import type { Locale } from "@app/i18n"
import { ThemeProvider } from "@app/ui/theme/provider"
import { ThemeScript } from "@app/ui/theme/script"
import { i18nProvider } from "fumadocs-ui/i18n"
import { DocsLayout } from "fumadocs-ui/layouts/docs"
import type { Metadata } from "next"
import { hasLocale, NextIntlClientProvider } from "next-intl"
import { setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import { DocsProvider } from "@/components/docs-provider"
import { Preferences } from "@/components/preferences"
import { getPathname, routing } from "@/i18n/routing"
import { docsTranslations, source } from "@/lib/docs"

export const metadata: Metadata = {
  metadataBase: new URL(process.env.DOCS_URL ?? "http://localhost:3002"),
  title: { default: brand.name, template: `%s · ${brand.name}` },
  icons: "/favicon.svg",
}

export default async function Layout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale as Locale)
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <NextIntlClientProvider>
          <ThemeProvider>
            <DocsProvider i18n={i18nProvider(docsTranslations, locale)}>
              <DocsLayout
                tree={source.getPageTree(locale)}
                nav={{ title: brand.name, url: getPathname({ locale, href: "/" }) }}
                slots={{ languageSelect: false, themeSwitch: Preferences }}
              >
                {children}
              </DocsLayout>
            </DocsProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
