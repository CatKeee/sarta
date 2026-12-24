import { Button } from "@app/ui/components/button"
import { Spinner } from "@app/ui/components/spinner"
import { useMutation, useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { useDesktop } from "./context.tsx"
// #if web
import { webUrl } from "./context.tsx"
// #endif

export function useAppInfo() {
  const { bridge } = useDesktop()
  return useQuery({ queryKey: ["info"], queryFn: () => bridge.info(), staleTime: Infinity }).data
}

export function Updates() {
  const t = useTranslations("desktop")
  const { bridge } = useDesktop()
  const info = useAppInfo()
  const check = useMutation({
    mutationFn: () => bridge.checkUpdate(),
    onError: () => toast.error(t("unsupported")),
  })
  const install = useMutation({
    mutationFn: () => bridge.installUpdate(),
    onError: () => toast.error(t("updateFailed")),
  })
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm">{info && t("version", { version: info.version })}</span>
        {check.data ? (
          <Button disabled={install.isPending} onClick={() => install.mutate()}>
            {install.isPending && <Spinner />}
            {t(install.isPending ? "installing" : "install")}
          </Button>
        ) : (
          <Button variant="outline" disabled={check.isPending} onClick={() => check.mutate()}>
            {check.isPending && <Spinner />}
            {t("checkUpdate")}
          </Button>
        )}
      </div>
      {check.data === null && <p className="text-sm text-muted-foreground">{t("upToDate")}</p>}
      {check.data && (
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-medium">{t("available", { version: check.data.version })}</p>
          <p className="whitespace-pre-wrap text-muted-foreground">{check.data.notes}</p>
        </div>
      )}
    </div>
  )
}

/** Blocks the whole UI below the minimum version set in the console. Doesn't block when the server is unreachable, so the app works offline */
export function useMustUpdate() {
  const { api } = useDesktop()
  const info = useAppInfo()
  return (
    useQuery({
      queryKey: ["must-update", info?.version],
      queryFn: () => api.public.releases.check({ version: info!.version }),
      enabled: !!info?.packaged,
      refetchInterval: 3_600_000,
      retry: false,
    }).data?.mustUpdate ?? false
  )
}

export function MustUpdate() {
  const t = useTranslations("desktop")
  // #if web
  const { bridge } = useDesktop()
  // #endif
  return (
    <main className="mx-auto flex h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <p>{t("mustUpdate")}</p>
      <Updates />
      {/* #if web */}
      <Button
        variant="ghost"
        className="self-start"
        onClick={() => void bridge.openExternal(`${webUrl}/download`)}
      >
        {t("getInstaller")}
      </Button>
      {/* #endif */}
    </main>
  )
}
