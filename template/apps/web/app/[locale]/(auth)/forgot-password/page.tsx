import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { ForgotPasswordForm } from "@/components/auth-forms"

export const generateMetadata = async () => ({ title: (await getTranslations("account"))("forgotTitle") })

export default function Page() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  )
}
