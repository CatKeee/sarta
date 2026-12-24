import "./styles.css"
import { createRouter, RouterProvider } from "@tanstack/react-router"
import { QueryClientProvider } from "@tanstack/react-query"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { ConfirmProvider } from "./components/dialogs.tsx"
import { queryClient } from "./lib/api.ts"
import { I18nProvider } from "./lib/i18n.tsx"
import { routeTree } from "./routeTree.gen.ts"

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  // New pages start at the top, going back returns to where you were
  scrollRestoration: true,
  scrollToTopSelectors: ["[data-slot=scroll-pane]"],
})
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <ConfirmProvider>
          <RouterProvider router={router} />
        </ConfirmProvider>
      </QueryClientProvider>
    </I18nProvider>
  </StrictMode>,
)
