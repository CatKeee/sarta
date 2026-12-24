import "./styles.css"
import { Toaster } from "@app/ui/components/sonner"
import { ThemeProvider } from "@app/ui/theme/provider"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./app.tsx"
import type { DesktopBridge } from "./bridge.ts"
import { DesktopProvider } from "./context.tsx"
import { I18nProvider } from "./i18n.tsx"

export function mount(bridge: DesktopBridge) {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <I18nProvider>
        <QueryClientProvider client={new QueryClient()}>
          <ThemeProvider>
            <DesktopProvider bridge={bridge}>
              <App />
            </DesktopProvider>
            <Toaster position="top-center" />
          </ThemeProvider>
        </QueryClientProvider>
      </I18nProvider>
    </StrictMode>,
  )
}
