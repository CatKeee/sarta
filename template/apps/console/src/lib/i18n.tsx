/// <reference types="@app/i18n/types" />
import { allMessages, isLocale, matchLocale, type Locale } from "@app/i18n"
import { createContext, use, useState, type ReactNode } from "react"
import { IntlProvider } from "use-intl"

const initial = (): Locale => {
  try {
    const saved = localStorage.getItem("locale")
    if (isLocale(saved)) return saved
  } catch {}
  return matchLocale(navigator.languages)
}
let current = initial()
document.documentElement.lang = current

const Context = createContext<(locale: Locale) => void>(() => {})
export const useSetLocale = () => use(Context)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState(current)
  const change = (next: Locale) => {
    current = next
    document.documentElement.lang = next
    try {
      localStorage.setItem("locale", next)
    } catch {}
    setLocale(next)
  }
  return (
    <Context value={change}>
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

/** Error text outside components (works inside too). Unknown codes show a general message plus the code */
export function errorText(code: string): string {
  const messages: Record<string, string> = allMessages[current].errors
  return messages[code] ?? `${messages.INTERNAL_SERVER_ERROR} (${code})`
}
