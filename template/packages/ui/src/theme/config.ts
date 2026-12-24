import { palettes } from "./palettes.ts"

export const paletteIds = Object.keys(palettes) as Palette[]
export const modes = ["system", "light", "dark"] as const
export const radii = ["sharp", "default", "round"] as const
export const sizes = ["compact", "default", "large"] as const

export type Palette = keyof typeof palettes
export interface Appearance {
  palette: Palette
  mode: (typeof modes)[number]
  radius: (typeof radii)[number]
  size: (typeof sizes)[number]
}
export const defaultAppearance: Appearance = {
  palette: "graphite",
  mode: "system",
  radius: "default",
  size: "default",
}
export const storageKey = "appearance"

/** Default theme from the site settings; personal preferences (localStorage) win */
export const siteAppearance = (settings: Record<string, unknown>): Partial<Appearance> => ({
  ...(paletteIds.includes(settings["appearance.palette"] as Palette) && {
    palette: settings["appearance.palette"] as Palette,
  }),
  ...(modes.includes(settings["appearance.mode"] as Appearance["mode"]) && {
    mode: settings["appearance.mode"] as Appearance["mode"],
  }),
})

/** Runs synchronously at the very top of <head> to avoid a flash. Must be self-contained */
export const themeScript = (site: Partial<Appearance> = {}) =>
  `(function(){var a=${JSON.stringify({ ...defaultAppearance, ...site }).replace(/</g, "\\u003c")};try{Object.assign(a,JSON.parse(localStorage.getItem("${storageKey}")||"{}"))}catch(e){}` +
  `var r=document.documentElement;r.dataset.palette=a.palette;r.dataset.radius=a.radius;r.dataset.size=a.size;` +
  `r.classList.toggle("dark",a.mode==="dark"||(a.mode==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))})()`
