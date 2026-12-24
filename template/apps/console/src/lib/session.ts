import { brand } from "@app/config/brand"
import type { Permission, PublicSettings } from "@app/contract"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { api } from "./api.ts"

export const meQuery = () => api.admin.system.me.queryOptions({ staleTime: 60_000 })
export const siteQuery = () => api.public.system.settings.queryOptions({ staleTime: 300_000 })

/** Name and logo from the settings, with fallbacks until they are loaded */
export function useSite() {
  const settings = (useQuery(siteQuery()).data ?? {}) as Partial<PublicSettings>
  return {
    name: settings["site.name"] || brand.name,
    logo: settings["site.logo"],
    logoDark: settings["site.logoDark"],
    favicon: settings["site.favicon"],
  }
}

export const useMe = () => useSuspenseQuery(meQuery()).data
/** Frontend checks only hide things; the backend does the real check */
export function useCan() {
  const me = useMe()
  return (permission?: Permission) => !permission || me.permissions.includes(permission)
}
