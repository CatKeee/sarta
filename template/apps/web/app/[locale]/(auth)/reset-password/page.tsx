import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { ResetPasswordForm } from "@/components/auth-forms"

export const generateMetadata = async () => ({ title: (await getTranslations("account"))("resetTitle") })

export default function Page() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  )
}
