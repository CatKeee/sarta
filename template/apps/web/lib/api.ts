"use client"

import { createApiClient } from "@app/contract/client"
import { createTanstackQueryUtils } from "@orpc/tanstack-query"

/** Calls the API from the browser: api.app.xxx.queryOptions() */
export const client = createApiClient({
  url: typeof window === "undefined" ? "http://localhost/api/rpc" : `${window.location.origin}/api/rpc`,
})
export const api = createTanstackQueryUtils(client)
