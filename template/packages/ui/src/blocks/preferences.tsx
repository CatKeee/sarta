"use client"

import { Button } from "@app/ui/components/button"
import { Popover, PopoverContent, PopoverTrigger } from "@app/ui/components/popover"
import { AppearancePicker } from "@app/ui/theme/picker"
import { useTheme } from "@app/ui/theme/provider"
import { PaletteIcon } from "lucide-react"
import { useTranslations } from "use-intl"
import { SimpleSelect } from "./fields.tsx"

/** Language and appearance, shared by the console and website, before and after signing in */
export function Preferences<L extends string>({
  locale,
  localeNames,
  onLocaleChange,
}: {
  locale: L
  localeNames: Record<L, string>
  onLocaleChange: (locale: L) => void
}) {
  const t = useTranslations()
  const { reset } = useTheme()
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" size="icon" aria-label={t("appearance.title")} />}>
        <PaletteIcon />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(26rem,calc(100vw-2rem))] gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm">{t("common.language")}</span>
          <SimpleSelect<L>
            value={locale}
            onChange={onLocaleChange}
            aria-label={t("common.language")}
            options={(Object.keys(localeNames) as L[]).map((l) => ({ value: l, label: localeNames[l] }))}
          />
        </div>
        <AppearancePicker t={(key) => t(`appearance.${key}` as never)} />
        <Button variant="ghost" size="sm" className="self-end text-muted-foreground" onClick={reset}>
          {t("appearance.reset")}
        </Button>
      </PopoverContent>
    </Popover>
  )
}
