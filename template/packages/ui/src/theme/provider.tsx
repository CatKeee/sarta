"use client"

import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { defaultAppearance, storageKey, type Appearance } from "./config.ts"

interface ThemeContext {
  appearance: Appearance
  dark: boolean
  /** Saves only what the person changed; the rest keeps following the site default */
  setAppearance: (patch: Partial<Appearance>) => void
  reset: () => void
}
const Context = createContext<ThemeContext | null>(null)

const read = (): Partial<Appearance> => {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Partial<Appearance>
  } catch {
    return {}
  }
}
const write = (value: Partial<Appearance>) => {
  try {
    if (Object.keys(value).length) localStorage.setItem(storageKey, JSON.stringify(value))
    else localStorage.removeItem(storageKey)
  } catch {
    // Private browsing can't store this, so it only lasts for this visit
  }
}

export function ThemeProvider({ site, children }: { site?: Partial<Appearance>; children: ReactNode }) {
  const [own, setOwn] = useState<Partial<Appearance>>({})
  const [loaded, setLoaded] = useState(false)
  const [systemDark, setSystemDark] = useState(false)

  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)")
    const sync = () => setSystemDark(media.matches)
    const onStorage = (event: StorageEvent) => event.key === storageKey && setOwn(read())
    sync()
    setOwn(read())
    setLoaded(true)
    media.addEventListener("change", sync)
    window.addEventListener("storage", onStorage)
    return () => {
      media.removeEventListener("change", sync)
      window.removeEventListener("storage", onStorage)
    }
  }, [])

  const appearance = useMemo(() => ({ ...defaultAppearance, ...site, ...own }), [site, own])
  const dark = appearance.mode === "dark" || (appearance.mode === "system" && systemDark)

  useEffect(() => {
    if (!loaded) return // themeScript handles the first paint
    const root = document.documentElement
    root.dataset.palette = appearance.palette
    root.dataset.radius = appearance.radius
    root.dataset.size = appearance.size
    root.classList.toggle("dark", dark)
  }, [loaded, appearance, dark])

  const setAppearance = useCallback((patch: Partial<Appearance>) => {
    const next = { ...read(), ...patch }
    write(next)
    setOwn(next)
  }, [])
  const reset = useCallback(() => {
    write({})
    setOwn({})
  }, [])

  const value = useMemo(
    () => ({ appearance, dark, setAppearance, reset }),
    [appearance, dark, setAppearance, reset],
  )
  return <Context value={value}>{children}</Context>
}

export function useTheme() {
  const value = use(Context)
  if (!value) throw new Error("useTheme must be used inside ThemeProvider")
  return value
}
