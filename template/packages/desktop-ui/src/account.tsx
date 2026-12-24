import { errorCode } from "@app/contract/client"
import { Button } from "@app/ui/components/button"
import { Spinner } from "@app/ui/components/spinner"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { useDesktop, webUrl } from "./context.tsx"

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)))

/** Sign in through the system browser (PKCE): the returning link only carries a one-time code, which is useless without the verifier */
export function Account() {
  const t = useTranslations()
  const { bridge, api, token, setToken } = useDesktop()
  const [pending, setPending] = useState<{ verifier: string; state: string }>()
  const me = useQuery({
    queryKey: ["me", token],
    queryFn: () => api.app.users.me(),
    enabled: !!token,
    retry: false,
  })
  const expired = me.error && errorCode(me.error) === "UNAUTHORIZED"

  useEffect(() => {
    if (expired) void setToken(null)
  }, [expired, setToken])
  useEffect(() => {
    if (!pending) return
    return bridge.onDeepLink((link) => {
      const url = new URL(link)
      const code = url.searchParams.get("code")
      if (url.host !== "auth" || !code || url.searchParams.get("state") !== pending.state) return
      setPending(undefined)
      api.public.desktop
        .exchange({ code, verifier: pending.verifier })
        .then((r) => setToken(r.token))
        .catch(() => toast.error(t("desktop.signInFailed")))
    })
  }, [pending, bridge, api, setToken, t])

  const start = async () => {
    const next = { verifier: random(), state: random() }
    const challenge = base64url(
      new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(next.verifier))),
    )
    setPending(next)
    await bridge.openExternal(
      `${webUrl}/desktop/authorize?${new URLSearchParams({ challenge, state: next.state })}`,
    )
  }
  const signOut = useMutation({ mutationFn: () => setToken(null) })

  if (token)
    return (
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 text-sm">
          {me.data ? (
            <>
              <p className="truncate font-medium">{me.data.name}</p>
              <p className="truncate text-muted-foreground">{me.data.email}</p>
            </>
          ) : me.error ? (
            <p>{t(`errors.${errorCode(me.error)}` as never)}</p>
          ) : (
            <Spinner />
          )}
        </div>
        <Button variant="outline" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
          {t("common.signOut")}
        </Button>
      </div>
    )
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-sm text-muted-foreground">{t(pending ? "desktop.waiting" : "desktop.signInHint")}</p>
      <Button onClick={() => void start()}>{t("desktop.signIn")}</Button>
    </div>
  )
}
