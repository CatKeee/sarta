import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { getConnInfo } from "@hono/node-server/conninfo"
import { serveStatic } from "@hono/node-server/serve-static"
import { OpenAPIGenerator } from "@orpc/openapi"
import { OpenAPIHandler } from "@orpc/openapi/fetch"
import { ORPCError } from "@orpc/server"
import { RPCHandler } from "@orpc/server/fetch"
import {
  experimental_ZodSmartCoercionPlugin as ZodSmartCoercionPlugin,
  ZodToJsonSchemaConverter,
} from "@orpc/zod/zod4"
import { contract } from "@app/contract"
import { sql } from "drizzle-orm"
import { Hono } from "hono"
// #if desktop
import { cors } from "hono/cors"
// #endif
import { secureHeaders } from "hono/secure-headers"
import ipaddr from "ipaddr.js"
import { CLIENT_IP_HEADER, isTrustedOrigin } from "./core/auth/shared.ts"
import { staffAuth } from "./core/auth/staff.ts"
import { db } from "./core/db/index.ts"
import { env, isProd } from "./core/env.ts"
import { appError } from "./core/errors.ts"
import { logger } from "./core/logger.ts"
import { router, routes } from "./modules.gen.ts"

export interface AppEnv {
  Variables: { requestId: string; ip: string | null; headers: Headers }
}

const trusted = env.TRUSTED_PROXIES.split(",").map((c) => ipaddr.parseCIDR(c.trim()))
const isTrustedProxy = (ip: string) => {
  const address = ipaddr.process(ip)
  return trusted.some(
    ([range, bits]) => address.kind() === range.kind() && address.match(range as never, bits),
  )
}
/** Skip trusted proxies from right to left; the first untrusted address is the client. Anything the client forged sits further left and is never used */
export function clientIp(peer: string | undefined, forwarded: string | undefined): string | null {
  let current = peer
  const chain = (forwarded ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  while (current && ipaddr.isValid(current) && isTrustedProxy(current)) {
    const next = chain.pop()
    if (!next || !ipaddr.isValid(next)) break
    current = next
  }
  return current && ipaddr.isValid(current) ? ipaddr.process(current).toString() : null
}

// #if desktop
/** Origins of the desktop windows (Tauri and Electron). The desktop app uses bearer tokens, not cookies */
const desktopOrigins = [
  "app://bundle",
  "tauri://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
]
// #endif

export const app = new Hono<AppEnv>()

app.use(
  secureHeaders({
    crossOriginResourcePolicy: false,
    xFrameOptions: "SAMEORIGIN",
    strictTransportSecurity: isProd ? "max-age=31536000" : false,
  }),
)
// #if desktop
app.use(
  "/api/*",
  cors({
    origin: desktopOrigins,
    allowHeaders: ["authorization", "content-type"],
    exposeHeaders: ["set-auth-token"],
    maxAge: 600,
  }),
)
// #endif
app.use(async (c, next) => {
  const requestId = crypto.randomUUID()
  let peer: string | undefined
  try {
    peer = getConnInfo(c).remote.address
  } catch {} // tests have no real connection
  const ip = clientIp(peer, c.req.header("x-forwarded-for"))
  const headers = new Headers(c.req.raw.headers)
  headers.delete(CLIENT_IP_HEADER)
  if (ip) headers.set(CLIENT_IP_HEADER, ip)
  c.set("requestId", requestId)
  c.set("ip", ip)
  c.set("headers", headers)
  c.header("x-request-id", requestId)
  const start = performance.now()
  await next()
  if (c.req.path.startsWith("/api/"))
    logger.info(
      {
        requestId,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        ms: Math.round(performance.now() - start),
        ip,
      },
      "request",
    )
})
// CSRF protection: writes that carry a cookie must come from our own sites
app.use("/api/*", async (c, next) => {
  const origin = c.req.header("origin")
  if (
    !["GET", "HEAD", "OPTIONS"].includes(c.req.method) &&
    origin &&
    c.req.header("cookie") &&
    !isTrustedOrigin(origin, c.req.raw.headers)
  )
    throw appError("FORBIDDEN")
  await next()
})
app.onError((error, c) => {
  const known = error instanceof ORPCError ? error : undefined
  if (!known) logger.error({ err: error, requestId: c.get("requestId") }, "Unhandled error")
  const status = known?.status ?? 500
  return c.json(
    {
      code: known?.code ?? "INTERNAL_SERVER_ERROR",
      status,
      message: known?.message ?? "Internal Server Error",
      data: known?.data ?? null,
      requestId: c.get("requestId"),
    },
    status as 500,
  )
})

app.get("/healthz", (c) => c.json({ ok: true }))
app.get("/readyz", async (c) => {
  await db.select({ one: sql`1` }).from(sql`(select 1) as probe`)
  return c.json({ ok: true })
})

app.all("/api/auth/admin/*", (c) => staffAuth.handler(new Request(c.req.raw, { headers: c.get("headers") })))
for (const route of routes) app.route("/", route)

async function logUnexpected<T>({ next }: { next: () => Promise<T> }): Promise<T> {
  try {
    return await next()
  } catch (error) {
    if (!(error instanceof ORPCError) || error.status >= 500) logger.error({ err: error }, "Procedure failed")
    throw error
  }
}
const rpc = new RPCHandler(router, { interceptors: [logUnexpected] })
const rest = new OpenAPIHandler(router, {
  interceptors: [logUnexpected],
  plugins: [new ZodSmartCoercionPlugin()],
})
const context = (c: {
  get: { (k: "headers"): Headers; (k: "ip"): string | null; (k: "requestId"): string }
}) => ({ headers: c.get("headers"), ip: c.get("ip"), requestId: c.get("requestId") })
// Type-safe entry used by the frontends
app.all("/api/rpc/*", async (c, next) => {
  const result = await rpc.handle(c.req.raw, { prefix: "/api/rpc", context: context(c) })
  return result.matched ? result.response : next()
})
// The same API as REST, for scripts and services in other languages
app.all("/api/v1/*", async (c, next) => {
  const result = await rest.handle(c.req.raw, { prefix: "/api/v1", context: context(c) })
  return result.matched ? result.response : next()
})
export const openapi = () =>
  new OpenAPIGenerator({ schemaConverters: [new ZodToJsonSchemaConverter()] }).generate(contract, {
    info: { title: "API", version: "1.0.0" },
    servers: [{ url: "/api/v1" }],
  })
if (!isProd) app.get("/api/openapi.json", async (c) => c.json(await openapi()))
app.all("/api/*", () => {
  throw appError("NOT_FOUND")
})

// In production the API serves the console itself, which saves a process
if (existsSync(path.join(env.CONSOLE_DIST, "index.html"))) {
  const index = readFileSync(path.join(env.CONSOLE_DIST, "index.html"), "utf8")
  app.use("/assets/*", async (c, next) => {
    await next()
    if (c.res.ok) c.header("cache-control", "public, max-age=31536000, immutable")
  })
  app.use(serveStatic({ root: path.relative(process.cwd(), env.CONSOLE_DIST) || "." }))
  app.get("*", (c) => {
    c.header("cache-control", "no-cache")
    return c.html(index)
  })
}
