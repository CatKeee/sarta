"use client"

import { localeNames } from "@app/i18n"
import { Preferences as Shared } from "@app/ui/blocks/preferences"
import { useLocale } from "next-intl"
import { usePathname, useRouter } from "@/i18n/routing"

export function Preferences() {
  const pathname = usePathname()
  const router = useRouter()
  return (
    <Shared
      locale={useLocale()}
      localeNames={localeNames}
      onLocaleChange={(locale) => router.replace(pathname + window.location.search, { locale })}
    />
  )
}
