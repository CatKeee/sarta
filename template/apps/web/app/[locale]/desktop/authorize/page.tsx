import type { Locale } from "@app/i18n"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { DesktopAuthorize } from "@/components/desktop-authorize"
import { getPathname, redirect } from "@/i18n/routing"
import { getUser } from "@/lib/server"

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" }

/** The desktop app opens this page; once confirmed, it returns to the app with a one-time code */
export default async function Page({ params, searchParams }: PageProps<"/[locale]/desktop/authorize">) {
  const locale = (await params).locale as Locale
  const { challenge, state } = await searchParams
  const t = await getTranslations("desktopAuth")
  const valid =
    typeof challenge === "string" &&
    /^[\w-]{43,128}$/.test(challenge) &&
    typeof state === "string" &&
    /^[\w-]{16,128}$/.test(state)
  const user = valid ? await getUser() : null
  if (valid && !user) {
    const back = `${getPathname({ locale, href: "/desktop/authorize" })}?${new URLSearchParams({ challenge, state })}`
    return redirect({ href: { pathname: "/login", query: { redirect: back } }, locale })
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-4">
      <h1 className="text-xl font-semibold">{t("title")}</h1>
      {valid && user ? (
        <DesktopAuthorize email={user.email} challenge={challenge} state={state} />
      ) : (
        <p className="text-muted-foreground">{t("invalid")}</p>
      )}
    </main>
  )
}
