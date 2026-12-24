import { settingRows } from "@app/ui/blocks/settings-dialog"
import { Button } from "@app/ui/components/button"
import { AppearancePicker } from "@app/ui/theme/picker"
import { useTheme } from "@app/ui/theme/provider"
import { useTranslations } from "use-intl"

export function AppearancePanel() {
  const t = useTranslations()
  const { reset } = useTheme()
  return (
    <>
      <AppearancePicker className={settingRows} t={(key) => t(`appearance.${key}` as never)} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{t("profile.appearanceHint")}</p>
        <Button variant="ghost" size="sm" onClick={reset}>
          {t("appearance.reset")}
        </Button>
      </div>
    </>
  )
}
