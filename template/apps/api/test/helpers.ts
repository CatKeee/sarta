import { createApiClient } from "@app/contract/client"
import type { ApiClient } from "@app/contract"
import { app } from "../src/app.ts"
import { createStaff } from "../src/core/auth/staff.ts"
import { db, migrate } from "../src/core/db/index.ts"
import { roles, staffRoles } from "../src/core/db/schema.ts"
import { createFirstAdmin, setupRequired } from "../src/setup.ts"

const origin = "http://localhost:5173"
export const password = "correct-horse-battery"

/** Calls the app in-process without a port and keeps cookies */
export function browser(headers: Record<string, string> = {}) {
  const cookies = new Map<string, string>()
  const request = async (path: string, init: RequestInit = {}) => {
    const h = new Headers(init.headers)
    h.set("origin", origin)
    h.set("host", "localhost:5173")
    if (cookies.size) h.set("cookie", [...cookies].map(([k, v]) => `${k}=${v}`).join("; "))
    for (const [k, v] of Object.entries(headers)) h.set(k, v)
    const response = await app.request(path, { ...init, headers: h })
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(";")
      const at = pair!.indexOf("=")
      if (/max-age=0/i.test(line)) cookies.delete(pair!.slice(0, at))
      else cookies.set(pair!.slice(0, at), pair!.slice(at + 1))
    }
    return response
  }
  const api: ApiClient = createApiClient({
    url: `${origin}/api/rpc`,
    fetch: async (input) => {
      const r = input as Request
      return request(new URL(r.url).pathname + new URL(r.url).search, {
        method: r.method,
        headers: r.headers,
        body: r.method === "GET" ? undefined : await r.text(),
      })
    },
  })
  const post = (path: string, body: unknown) =>
    request(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  return { api, request, post }
}

export const admin = { email: "admin@example.com", name: "Admin" }

export async function signIn(email: string) {
  const b = browser()
  const response = await b.post("/api/auth/admin/sign-in/email", { email, password })
  if (!response.ok) throw new Error(`Sign-in failed: ${response.status} ${await response.text()}`)
  return b
}

let ready: Promise<void> | undefined
export const prepare = () =>
  (ready ??= (async () => {
    await migrate()
    if (await setupRequired()) await createFirstAdmin({ ...admin, password })
  })())

/** Creates someone with only the given permissions and signs them in */
export async function staffWith(permissions: string[]) {
  const email = `${crypto.randomUUID()}@example.com`
  await db.transaction(async (tx) => {
    const row = await createStaff(tx, { name: "Limited", email, password })
    const [role] = await tx.insert(roles).values({ name: crypto.randomUUID(), permissions }).returning()
    await tx.insert(staffRoles).values({ staffId: row.id, roleId: role!.id })
  })
  return signIn(email)
}
