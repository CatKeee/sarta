"use client"

import { CheckIcon } from "lucide-react"
import { ToggleGroup, ToggleGroupItem } from "@app/ui/components/toggle-group"
import { cn } from "@app/ui/lib/utils"
import { modes, paletteIds, radii, sizes, type Appearance, type Palette } from "./config.ts"
import { palettes } from "./palettes.ts"
import { useTheme } from "./provider.tsx"

/** Palette picker, shared by the settings and setup pages */
export function PaletteSwatches({
  value,
  onChange,
  label,
  dark,
}: {
  value: Palette
  onChange: (value: Palette) => void
  label: (id: Palette) => string
  dark: boolean
}) {
  return (
    <div role="radiogroup" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {paletteIds.map((id) => {
        const c = palettes[id][dark ? "dark" : "light"]
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={value === id}
            onClick={() => onChange(id)}
            className={cn(
              "flex flex-col gap-1.5 rounded-lg p-1.5 text-xs text-muted-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
              value === id && "text-foreground",
            )}
          >
            <span
              className={cn(
                "flex h-10 w-full overflow-hidden rounded-md border",
                value === id && "border-primary ring-1 ring-primary",
              )}
              style={{ background: c.background }}
            >
              <span className="w-1/3" style={{ background: c.sidebar }} />
              <span
                className="m-auto grid size-4 place-items-center rounded-full"
                style={{ background: c.primary, color: c["primary-foreground"] }}
              >
                {value === id && <CheckIcon className="size-3" />}
              </span>
            </span>
            {label(id)}
          </button>
        )
      })}
    </div>
  )
}

function Choice<K extends "mode" | "radius" | "size">({
  name,
  options,
  title,
  t,
}: {
  name: K
  options: readonly Appearance[K][]
  title: string
  t: (key: string) => string
}) {
  const { appearance, setAppearance } = useTheme()
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm">{title}</span>
      <ToggleGroup
        variant="outline"
        size="sm"
        aria-label={title}
        value={[appearance[name]]}
        onValueChange={(next: string[]) =>
          next[0] && setAppearance({ [name]: next[0] } as Partial<Appearance>)
        }
      >
        {options.map((o) => (
          <ToggleGroupItem
            key={o}
            value={o}
            className="aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary"
          >
            {t(`${name}.${o}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

/** Keys of t are in the appearance namespace of i18n */
export function AppearancePicker({ t, className }: { t: (key: string) => string; className?: string }) {
  const { appearance, dark, setAppearance } = useTheme()
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <PaletteSwatches
        value={appearance.palette}
        dark={dark}
        onChange={(palette) => setAppearance({ palette })}
        label={(id) => t(`palette.${id}`)}
      />
      <Choice name="mode" options={modes} title={t("mode.title")} t={t} />
      <Choice name="radius" options={radii} title={t("radius.title")} t={t} />
      <Choice name="size" options={sizes} title={t("size.title")} t={t} />
    </div>
  )
}
