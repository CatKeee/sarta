import { getTranslations } from "next-intl/server"
import { getUser } from "@/lib/server"

export const generateMetadata = async () => ({ title: (await getTranslations("workspace"))("home") })

/** First page after signing in. Replace it with your product */
export default async function Page() {
  const [t, user] = await Promise.all([getTranslations("workspace"), getUser()])
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 p-6 sm:p-8">
      <h1 className="text-xl font-semibold">{t("greeting", { name: user?.name ?? "" })}</h1>
      <p className="text-muted-foreground">{t("hint")}</p>
    </div>
  )
}
