import { Hono } from "hono"
import type { AppEnv } from "../../app.ts"
import { appUsers } from "../../core/rpc.ts"
import { resolveUser, socialProviders, userAuth } from "./users.auth.ts"

appUsers.resolve = resolveUser

export const routes = new Hono<AppEnv>()
  .get("/api/auth/app-providers", (c) => c.json(socialProviders))
  .all("/api/auth/app/*", (c) => userAuth.handler(new Request(c.req.raw, { headers: c.get("headers") })))
