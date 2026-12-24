import { createApiClient, errorCode } from "@app/contract/client"
import { createTanstackQueryUtils } from "@orpc/tanstack-query"
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { errorText } from "./i18n.tsx"

export const client = createApiClient({ url: `${location.origin}/api/rpc` })
/** All queries and mutations start here: api.admin.posts.list.queryOptions({ input }) */
export const api = createTanstackQueryUtils(client)

/** Go back to sign-in when the session ends. Not being signed in yet is handled by the guard in routes/_app.tsx (which may lead to /setup) */
const signedOut = (error: unknown) => {
  const wasSignedIn = queryClient.getQueryData(api.admin.system.me.queryKey()) !== undefined
  if (errorCode(error) === "UNAUTHORIZED" && wasSignedIn)
    location.assign(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`)
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      // Retrying a 4xx is pointless
      retry: (count, error) =>
        ["NETWORK_ERROR", "INTERNAL_SERVER_ERROR"].includes(errorCode(error)) && count < 2,
    },
  },
  queryCache: new QueryCache({ onError: signedOut }),
  mutationCache: new MutationCache({
    // Failed mutations show a message; successful ones refresh every active query, so nobody has to list them
    onError: (error) => {
      signedOut(error)
      toast.error(errorText(errorCode(error)))
    },
    onSuccess: () => void queryClient.invalidateQueries(),
  }),
})
