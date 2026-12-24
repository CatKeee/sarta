import { defaultLocale, locales } from "@app/i18n"
import { createNavigation } from "next-intl/navigation"
import { defineRouting } from "next-intl/routing"

/** The default language has no prefix; others look like /zh-CN/blog */
export const routing = defineRouting({ locales, defaultLocale, localePrefix: "as-needed" })
/** Always use these for links inside the site; they add the language prefix */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing)
