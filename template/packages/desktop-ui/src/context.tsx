// #if backend
import type { ApiClient } from "@app/contract"
import { createApiClient } from "@app/contract/client"
import desktop from "@app/config/desktop.json" with { type: "json" }
// #endif
// #if login
import { useEffect, useState } from "react"
// #endif
import { createContext, use, useMemo, type ReactNode } from "react"
import type { DesktopBridge } from "./bridge.ts"

// #if backend
const dev = import.meta.env.DEV
const serverUrl = dev ? "http://localhost:3001" : desktop.serverUrl
// #endif
// #if web
export const webUrl = dev ? "http://localhost:3000" : desktop.webUrl
// #endif

interface Desktop {
  bridge: DesktopBridge
  // #if backend
  api: ApiClient
  // #endif
  // #if login
  token: string | null
  setToken: (token: string | null) => Promise<void>
  // #endif
}
const Context = createContext<Desktop | null>(null)

export function useDesktop() {
  const value = use(Context)
  if (!value) throw new Error("useDesktop must be used inside DesktopProvider")
  return value
}

export function DesktopProvider({ bridge, children }: { bridge: DesktopBridge; children: ReactNode }) {
  // #if login
  const [token, setState] = useState<string | null>()
  useEffect(() => {
    // If the keychain can't be read (e.g. access was denied), treat it as signed out
    bridge.getToken().then(setState, () => setState(null))
  }, [bridge])
  // #endif
  const value = useMemo<Desktop | null>(() => {
    // #if login
    if (token === undefined) return null
    // #endif
    return {
      bridge,
      // #if login
      token,
      setToken: async (next) => {
        await bridge.setToken(next)
        setState(next)
      },
      // #endif
      // #if backend
      api: createApiClient({
        url: `${serverUrl}/api/rpc`,
        // #if login
        headers: () => (token ? { authorization: `Bearer ${token}` } : ({} as Record<string, string>)),
        // #endif
        fetch: (request, init) => fetch(request, { ...init, credentials: "omit" }),
      }),
      // #endif
    }
  }, [
    bridge,
    // #if login
    token,
    // #endif
  ])
  return value && <Context value={value}>{children}</Context>
}
