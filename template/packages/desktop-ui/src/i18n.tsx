/// <reference types="@app/i18n/types" />
import { allMessages, isLocale, matchLocale, type Locale } from "@app/i18n"
import { createContext, use, useEffect, useState, type ReactNode } from "react"
import { IntlProvider } from "use-intl"

const Context = createContext<(locale: Locale) => void>(() => {})
export const useSetLocale = () => use(Context)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = localStorage.getItem("locale")
    return isLocale(saved) ? saved : matchLocale(navigator.languages)
  })
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return (
    <Context
      value={(next) => {
        localStorage.setItem("locale", next)
        setLocale(next)
      }}
    >
      <IntlProvider
        locale={locale}
        messages={allMessages[locale]}
        timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
      >
        {children}
      </IntlProvider>
    </Context>
  )
}
