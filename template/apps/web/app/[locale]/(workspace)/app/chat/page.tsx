import { getTranslations } from "next-intl/server"
import { Chat } from "@/components/chat"

export const generateMetadata = async () => ({ title: (await getTranslations("chat"))("title") })

export default function Page() {
  return <Chat />
}
