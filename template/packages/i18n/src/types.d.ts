import type { Locale, Messages } from "./index.ts"

// Types the keys of useTranslations: a wrong or missing message won't compile
declare module "use-intl" {
  interface AppConfig {
    Locale: Locale
    Messages: Messages
  }
}
