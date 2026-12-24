import { getTranslations } from "next-intl/server"
import { AccountSettings } from "@/components/account-settings"
import { getUser } from "@/lib/server"

export const generateMetadata = async () => ({ title: (await getTranslations("account"))("settings") })

export default async function Page() {
  const user = await getUser()
  return user && <AccountSettings name={user.name} />
}
