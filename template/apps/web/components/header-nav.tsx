"use client"

import { useTranslations } from "next-intl"
import { Link, usePathname } from "@/i18n/routing"
import { siteNav } from "./site-nav"

export function HeaderNav() {
  const t = useTranslations("site")
  const pathname = usePathname()
  return (
    <nav aria-label={t("navigation")} className="hidden items-center gap-1 text-sm md:flex">
      {siteNav.map(({ key, href }) => (
        <Link
          key={key}
          href={href}
          aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}
          className="rounded-md px-2.5 py-1.5 text-muted-foreground hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground"
        >
          {t(key)}
        </Link>
      ))}
    </nav>
  )
}
