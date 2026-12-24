"use client"

import { useState, type FormEvent } from "react"
import { useTranslations } from "use-intl"
import type { z } from "zod"

/** Forms validate with the contract's zod schemas, so frontend and backend share one set of rules */
export function useForm<S extends z.ZodType>(schema: S, initial: z.input<S>) {
  const t = useTranslations("common.validation")
  const [values, setValues] = useState<z.input<S>>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)

  const message = (issue: z.core.$ZodIssue): string => {
    if (issue.code === "too_small")
      return issue.origin === "string"
        ? issue.minimum === 1
          ? t("required")
          : t("tooShort", { min: String(issue.minimum) })
        : t("tooSmall", { min: String(issue.minimum) })
    if (issue.code === "too_big")
      return issue.origin === "string"
        ? t("tooLong", { max: String(issue.maximum) })
        : t("tooBig", { max: String(issue.maximum) })
    return issue.code === "invalid_format" ? t("format") : t("invalid")
  }
  const set = <K extends keyof z.input<S>>(key: K, value: z.input<S>[K]) => {
    setValues((v) => ({ ...(v as object), [key]: value }) as z.input<S>)
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([name]) => name !== key)))
    setDirty(true)
  }
  const submit = (onValid: (value: z.output<S>) => unknown) => (event?: FormEvent) => {
    event?.preventDefault()
    const result = schema.safeParse(values)
    if (result.success) {
      setErrors({})
      return void onValid(result.data)
    }
    setErrors(
      Object.fromEntries(result.error.issues.toReversed().map((i) => [String(i.path[0] ?? ""), message(i)])),
    )
  }
  const reset = (next: z.input<S>) => {
    setValues(next)
    setErrors({})
    setDirty(false)
  }
  return { values, set, errors, setErrors, submit, reset, dirty }
}
