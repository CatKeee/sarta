import { lookup } from "node:dns"
import ipaddr from "ipaddr.js"
import { Agent, fetch as undiciFetch } from "undici"
import { appError } from "./errors.ts"

/** Always use safeFetch for user-supplied addresses: it refuses private and reserved ranges, so the server can't be used to reach internal hosts (SSRF) */
export function isPublicIp(address: string): boolean {
  if (!ipaddr.isValid(address)) return false
  return ipaddr.process(address).range() === "unicast"
}

// Checked when connecting, so re-pointing the domain to a private address after the check doesn't help
const agent = new Agent({
  connect: {
    lookup: (hostname, options, callback) =>
      lookup(hostname, { ...options, all: true }, (error, addresses) => {
        if (error) return callback(error, "", 0)
        const blocked = addresses.some((a) => !isPublicIp(a.address))
        if (blocked || !addresses[0]) return callback(new Error(`BLOCKED_ADDRESS ${hostname}`), "", 0)
        if (options.all)
          return (callback as unknown as (e: null, a: typeof addresses) => void)(null, addresses)
        callback(null, addresses[0].address, addresses[0].family)
      }),
  },
})

export async function safeFetch(
  input: string,
  init: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal } = {},
) {
  let url = new URL(input)
  for (let hop = 0; hop < 5; hop++) {
    const host = url.hostname.replace(/^\[|\]$/g, "")
    // A literal IP never goes through lookup, so check it here
    if (!/^https?:$/.test(url.protocol) || (ipaddr.isValid(host) && !isPublicIp(host)))
      throw appError("ADDRESS_BLOCKED", 400)
    const response = await undiciFetch(url, {
      ...init,
      dispatcher: agent,
      redirect: "manual",
      signal: init.signal ?? AbortSignal.timeout(60_000),
    }).catch((error) => {
      if (String(error?.cause).includes("BLOCKED_ADDRESS")) throw appError("ADDRESS_BLOCKED", 400)
      throw error
    })
    const location = response.headers.get("location")
    if (response.status < 300 || response.status >= 400 || !location) return response
    await response.body?.cancel()
    url = new URL(location, url)
  }
  throw appError("ADDRESS_BLOCKED", 400)
}
