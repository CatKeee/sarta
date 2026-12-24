import { createTranslator } from "use-intl/core"
import { messages } from "./messages.gen.ts"

/** Languages are registered only here. To add one: add an entry, then a directory of the same name in src/messages/ */
export const localeNames = { en: "English", "zh-CN": "简体中文" } as const
export type Locale = keyof typeof localeNames
export const locales = Object.keys(localeNames) as Locale[]
export const defaultLocale: Locale = "en"

/** The default language sets the shape; a missing key in another language is a compile error */
export type Messages = (typeof messages)["en"]
export const allMessages: Record<Locale, Messages> = messages

export const isLocale = (value: unknown): value is Locale => typeof value === "string" && value in localeNames

/** Picks the best language from a list such as Accept-Language */
export function matchLocale(accepted: string | readonly string[] | null | undefined): Locale {
  const list =
    typeof accepted === "string" ? accepted.split(",").map((s) => s.split(";")[0]!.trim()) : (accepted ?? [])
  for (const tag of list) {
    const lower = tag.toLowerCase()
    const hit =
      locales.find((l) => l.toLowerCase() === lower) ??
      locales.find((l) => l.split("-")[0]!.toLowerCase() === lower.split("-")[0])
    if (hit) return hit
  }
  return defaultLocale
}

/** For emails sent by the backend; pages use useTranslations */
export const translator = <N extends keyof Messages & string>(locale: Locale, namespace: N) =>
  createTranslator<Messages, N>({ locale, messages: allMessages[locale], namespace: namespace as never })
