import "server-only"
import { brand } from "@app/config/brand"
import { createApiClient } from "@app/contract/client"
import type { PublicSettings } from "@app/contract"
// #if users
import { cookies } from "next/headers"
// #endif
import { cache } from "react"

const url = `${process.env.API_ORIGIN ?? "http://localhost:3001"}/api/rpc`
export const siteUrl = process.env.WEB_URL ?? "http://localhost:3000"

/** Reads public content on the server: GET requests, cached for 60 seconds */
export const publicApi = createApiClient({
  url,
  method: "GET",
  fetch: (request, init) =>
    fetch(request, { ...init, credentials: "omit", next: { revalidate: 60 } } as RequestInit),
}).public

/** Site settings. The backend may not be running during a build, so fall back to defaults */
export const getSite = cache(async () => {
  const settings = (await publicApi.system.settings().catch(() => ({}))) as Partial<PublicSettings>
  return {
    settings,
    logo: settings["site.logo"],
    logoDark: settings["site.logoDark"],
    name: settings["site.name"] || brand.name,
    description: settings["site.description"] || brand.description,
  }
})

// #if users
/** The signed-in user, or null */
export const getUser = cache(async () => {
  const cookie = (await cookies()).toString()
  if (!cookie) return null
  const client = createApiClient({
    url,
    headers: () => ({ cookie }),
    fetch: (request, init) => fetch(request, { ...init, cache: "no-store" }),
  })
  return client.app.users.me().catch((error: { code?: string }) => {
    if (error.code === "UNAUTHORIZED") return null
    throw error
  })
})
// #endif
