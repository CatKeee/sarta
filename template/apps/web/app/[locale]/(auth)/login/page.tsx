import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { SignInForm } from "@/components/auth-forms"

export const generateMetadata = async () => ({ title: (await getTranslations("account"))("signInTitle") })

export default function Page() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  )
}
