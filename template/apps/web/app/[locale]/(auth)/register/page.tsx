import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { SignUpForm } from "@/components/auth-forms"
import { getSite } from "@/lib/server"

export const generateMetadata = async () => ({ title: (await getTranslations("account"))("signUpTitle") })

export default async function Page() {
  const { settings } = await getSite()
  return (
    <Suspense>
      <SignUpForm allowed={settings["users.allowSignup"] ?? true} />
    </Suspense>
  )
}
