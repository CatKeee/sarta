"use client"

import { Button } from "@app/ui/components/button"
import { useTranslations } from "next-intl"
import { Link } from "@/i18n/routing"
import { auth } from "@/lib/auth"

/** Website pages are statically cached, so the browser works out whether someone is signed in */
export function SessionLink() {
  const t = useTranslations("site")
  const { data } = auth.useSession()
  return (
    <Button nativeButton={false} render={<Link href={data ? "/app" : "/login"} />}>
      {t(data ? "workspace" : "signIn")}
    </Button>
  )
}
