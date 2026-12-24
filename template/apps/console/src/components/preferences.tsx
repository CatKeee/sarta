import { localeNames } from "@app/i18n"
import { Preferences as Shared } from "@app/ui/blocks/preferences"
import { useLocale } from "use-intl"
import { useSetLocale } from "@/lib/i18n"

export const Preferences = () => (
  <Shared locale={useLocale()} localeNames={localeNames} onLocaleChange={useSetLocale()} />
)
