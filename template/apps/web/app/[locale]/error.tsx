"use client"

import { Button } from "@app/ui/components/button"
import { useTranslations } from "next-intl"

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations()
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-start justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">{t("site.error")}</h1>
      <p className="text-muted-foreground">{t("site.errorHint")}</p>
      <Button onClick={reset}>{t("common.retry")}</Button>
    </main>
  )
}
