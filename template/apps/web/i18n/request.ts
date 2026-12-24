import { allMessages, defaultLocale, isLocale } from "@app/i18n"
import { getRequestConfig } from "next-intl/server"

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale
  const locale = isLocale(requested) ? requested : defaultLocale
  return { locale, messages: allMessages[locale], timeZone: "Asia/Shanghai" }
})
