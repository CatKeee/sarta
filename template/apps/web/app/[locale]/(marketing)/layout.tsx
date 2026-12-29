import type { Locale } from "@app/i18n"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { HeaderNav } from "@/components/header-nav"
import { Logo } from "@/components/logo"
import { MobileNav } from "@/components/mobile-nav"
import { Preferences } from "@/components/preferences"
// #if users
import { SessionLink } from "@/components/session-link"
// #endif
import { SiteFooter } from "@/components/site-footer"

export default async function MarketingLayout({ children, params }: LayoutProps<"/[locale]">) {
  setRequestLocale((await params).locale as Locale)
  const t = await getTranslations("site")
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
          <HeaderNav />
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
      <SiteFooter />
    </div>
  )
}
