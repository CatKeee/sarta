import type { Locale } from "@app/i18n"
import { SiteMark } from "@app/ui/blocks/site-mark"
import { i18nProvider } from "fumadocs-ui/i18n"
import { DocsLayout } from "fumadocs-ui/layouts/docs"
import { setRequestLocale } from "next-intl/server"
import { DocsProvider } from "@/components/docs-provider"
import { Preferences } from "@/components/preferences"
import { getPathname } from "@/i18n/routing"
import { docsTranslations, source } from "@/lib/docs"
import { getSite } from "@/lib/server"

export default async function Layout({ children, params }: LayoutProps<"/[locale]/docs">) {
  const locale = (await params).locale as Locale
  setRequestLocale(locale)
  const { name, logo, logoDark } = await getSite()
  return (
    <DocsProvider i18n={i18nProvider(docsTranslations, locale)}>
      <DocsLayout
        tree={source.getPageTree(locale)}
        nav={{
          title: (
            <>
              <SiteMark name={name} logo={logo} logoDark={logoDark} className="size-6" />
              {name}
            </>
          ),
          url: getPathname({ locale, href: "/" }),
        }}
        slots={{ languageSelect: false, themeSwitch: Preferences }}
      >
        {children}
      </DocsLayout>
    </DocsProvider>
  )
}
