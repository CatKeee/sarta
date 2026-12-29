import { getTranslations } from "next-intl/server"
import type { ReactNode } from "react"
import { Logo } from "@/components/logo"
import { siteNav } from "@/components/site-nav"
import { Link } from "@/i18n/routing"
import { getSite } from "@/lib/server"

const groups = ["product", "resources", "company"] as const

export async function SiteFooter() {
  const t = await getTranslations("site")
  const { name, description, settings } = await getSite()
  const email = settings["site.contactEmail"]
  const icp = settings["site.icp"]
  const legal = [
    { label: t("terms"), url: settings["legal.termsUrl"] },
    { label: t("privacy"), url: settings["legal.privacyUrl"] },
  ].filter((l) => l.url)
  const link = "w-fit text-muted-foreground hover:text-foreground"
  const columns = groups
    .map((group) => {
      const links: ReactNode[] = siteNav
        .filter((item) => item.group === group)
        .map(({ key, href }) => (
          <Link key={key} href={href} className={link}>
            {t(key)}
          </Link>
        ))
      if (group === "company" && email)
        links.push(
          <a key="contact" href={`mailto:${email}`} className={link}>
            {t("contact")}
          </a>,
        )
      return { group, links }
    })
    .filter(({ links }) => links.length)
  return (
    <footer className="border-t bg-sidebar text-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-12 sm:px-6 lg:py-16">
        <div className="flex flex-col gap-10 md:flex-row md:justify-between">
          <div className="flex max-w-xs flex-col items-start gap-3">
            <Logo />
            <p className="leading-6 text-pretty text-muted-foreground">{description}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-10 gap-y-8 sm:grid-cols-3 md:gap-x-16">
            {columns.map(({ group, links }) => (
              <nav key={group} aria-label={t(`groups.${group}`)} className="flex min-w-24 flex-col gap-2.5">
                <h2 className="mb-1 font-medium">{t(`groups.${group}`)}</h2>
                {links}
              </nav>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 border-t pt-6 text-muted-foreground">
          <span>{settings["legal.copyright"] || `© ${new Date().getFullYear()} ${name}`}</span>
          {legal.map(({ label, url }) => (
            <a key={label} href={url} className="hover:text-foreground">
              {label}
            </a>
          ))}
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
      </div>
    </footer>
  )
}
