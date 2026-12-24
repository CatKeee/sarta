import { getTranslations, setRequestLocale } from "next-intl/server"
import type { Locale } from "@app/i18n"
import { Logo } from "@/components/logo"
import { MobileNav } from "@/components/mobile-nav"
import { Preferences } from "@/components/preferences"
// #if users
import { SessionLink } from "@/components/session-link"
// #endif
import { siteNav } from "@/components/site-nav"
import { Link } from "@/i18n/routing"
import { getSite } from "@/lib/server"

export default async function MarketingLayout({ children, params }: LayoutProps<"/[locale]">) {
  setRequestLocale((await params).locale as Locale)
  const t = await getTranslations("site")
  const { name, settings } = await getSite()
  const email = settings["site.contactEmail"]
  const icp = settings["site.icp"]
  const legal = [
    { label: t("terms"), url: settings["legal.termsUrl"] },
    { label: t("privacy"), url: settings["legal.privacyUrl"] },
  ].filter((l) => l.url)
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-md focus:bg-popover focus:px-3 focus:py-2"
      >
        {t("skip")}
      </a>
      <header className="sticky top-0 z-20 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-5 text-sm sm:flex">
            {siteNav.map(({ key, href }) => (
              <Link key={key} href={href} className="text-muted-foreground hover:text-foreground">
                {t(key)}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Preferences />
            {/* #if users */}
            <SessionLink />
            {/* #endif */}
            <MobileNav />
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-8 text-sm text-muted-foreground sm:px-6">
          <span>{settings["legal.copyright"] || `© ${new Date().getFullYear()} ${name}`}</span>
          {legal.map(({ label, url }) => (
            <a key={label} href={url} className="hover:text-foreground">
              {label}
            </a>
          ))}
          {email && (
            <a href={`mailto:${email}`} className="hover:text-foreground">
              {t("contact")}
            </a>
          )}
          {icp && (
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground"
            >
              {icp}
            </a>
          )}
        </div>
      </footer>
    </div>
  )
}
