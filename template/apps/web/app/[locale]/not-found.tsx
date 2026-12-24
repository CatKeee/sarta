import { Button } from "@app/ui/components/button"
import { getTranslations } from "next-intl/server"
import { Link } from "@/i18n/routing"

export default async function NotFound() {
  const t = await getTranslations("site")
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">{t("notFound")}</h1>
      <p className="text-muted-foreground">{t("notFoundHint")}</p>
      <Button nativeButton={false} render={<Link href="/" />}>
        {t("home")}
      </Button>
    </main>
  )
}
