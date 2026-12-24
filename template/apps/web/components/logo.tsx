import { SiteMark } from "@app/ui/blocks/site-mark"
import { Link } from "@/i18n/routing"
import { getSite } from "@/lib/server"

export async function Logo() {
  const { name, logo, logoDark } = await getSite()
  return (
    <Link href="/" className="flex min-w-0 items-center gap-2 font-semibold">
      <SiteMark name={name} logo={logo} logoDark={logoDark} className="size-7" />
      <span className="truncate">{name}</span>
    </Link>
  )
}
