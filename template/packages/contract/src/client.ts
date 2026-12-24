import { createORPCClient, ORPCError } from "@orpc/client"
import { RPCLink } from "@orpc/client/fetch"
import type { ApiClient } from "./index.ts"

export { ORPCError }

export interface ClientOptions {
  /** Full address, e.g. `${location.origin}/api/rpc` */
  url: string
  headers?: () => Record<string, string> | Promise<Record<string, string>>
  fetch?: typeof fetch
  /** Read-only public procedures can use GET, so Next and CDNs can cache them */
  method?: "GET" | "POST"
}

/** Type-safe client shared by the console, website and desktop app */
export function createApiClient({
  url,
  headers,
  fetch: customFetch,
  method = "POST",
}: ClientOptions): ApiClient {
  const send = customFetch ?? fetch
  return createORPCClient(
    new RPCLink({
      url,
      method,
      headers: headers ?? (() => ({})),
      fetch: (request, init) => send(request, { ...init, credentials: "include" }),
    }),
  )
}

/** Backend error code (such as POST_SLUG_TAKEN); the frontends show errors.<code> */
export function errorCode(error: unknown): string {
  if (error instanceof TypeError) return "NETWORK_ERROR"
  // Sign-in and uploads don't go through RPC, but their errors carry a code too
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === "string" ? code : "INTERNAL_SERVER_ERROR"
}
