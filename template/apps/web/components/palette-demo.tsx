"use client"

import { PaletteSwatches } from "@app/ui/theme/picker"
import { useTheme } from "@app/ui/theme/provider"
import { useTranslations } from "next-intl"

/** The same choice as in the header's appearance menu: it changes the site for this visitor only */
export function PaletteDemo() {
  const t = useTranslations()
  const { appearance, dark, setAppearance } = useTheme()
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-10">
      <p className="text-sm text-muted-foreground">{t("home.palettes")}</p>
      <div className="md:w-104">
        <PaletteSwatches
          value={appearance.palette}
          dark={dark}
          onChange={(palette) => setAppearance({ palette })}
          label={(id) => t(`appearance.palette.${id}`)}
        />
      </div>
    </div>
  )
}
