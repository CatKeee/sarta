import { localeNames, locales, type Locale } from "@app/i18n"
import { SimpleSelect } from "@app/ui/blocks/fields"
import { SettingRow, settingRows } from "@app/ui/blocks/settings-dialog"
import { useLocale, useTranslations } from "use-intl"
import { useSetLocale } from "@/lib/i18n"

export function GeneralPanel() {
  const t = useTranslations()
  return (
    <div className={settingRows}>
      <SettingRow title={t("common.language")} description={t("profile.languageHint")}>
        <SimpleSelect<Locale>
          aria-label={t("common.language")}
          value={useLocale()}
          onChange={useSetLocale()}
          options={locales.map((l) => ({ value: l, label: localeNames[l] }))}
        />
      </SettingRow>
    </div>
  )
}
