"use client"

import { brand } from "@app/config/brand"
import { Button } from "@app/ui/components/button"
import { Spinner } from "@app/ui/components/spinner"
import { useMutation } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { api } from "@/lib/api"

export function DesktopAuthorize({
  email,
  challenge,
  state,
}: {
  email: string
  challenge: string
  state: string
}) {
  const t = useTranslations("desktopAuth")
  const authorize = useMutation(
    api.app.desktop.authorize.mutationOptions({
      onSuccess: ({ code }) =>
        window.location.assign(`${brand.scheme}://auth?${new URLSearchParams({ code, state })}`),
    }),
  )
  return (
    <>
      <p>{t("confirm", { email, app: brand.name })}</p>
      <p className="text-sm text-muted-foreground">{t("warning")}</p>
      {authorize.isSuccess && (
        <p role="status" className="text-sm">
          {t("opened")}
        </p>
      )}
      <Button
        size="lg"
        variant={authorize.isSuccess ? "outline" : "default"}
        disabled={authorize.isPending}
        onClick={() => authorize.mutate({ challenge })}
      >
        {authorize.isPending && <Spinner />}
        {t(authorize.isSuccess ? "reopen" : "continue")}
      </Button>
    </>
  )
}
