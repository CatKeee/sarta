"use client"

import { errorCode } from "@app/contract/client"
import { Toaster } from "@app/ui/components/sonner"
import type { Appearance } from "@app/ui/theme/config"
import { ThemeProvider } from "@app/ui/theme/provider"
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"

/** Turns error codes into text; codes without a translation show a general message */
export function useErrorText() {
  const t = useTranslations("errors")
  return (error: unknown) => {
    const code = errorCode(error)
    return t.has(code as never) ? t(code as never) : `${t("INTERNAL_SERVER_ERROR")} (${code})`
  }
}

export function Providers({ site, children }: { site: Partial<Appearance>; children: ReactNode }) {
  const errorText = useErrorText()
  const [queryClient] = useState(
    () =>
      new QueryClient({
        mutationCache: new MutationCache({ onError: (error) => toast.error(errorText(error)) }),
      }),
  )
  return (
    <ThemeProvider site={site}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      <Toaster position="top-center" />
    </ThemeProvider>
  )
}
