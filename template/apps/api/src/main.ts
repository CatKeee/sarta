import { serve } from "@hono/node-server"
import { app } from "./app.ts"
import { closeDb, migrate } from "./core/db/index.ts"
import { env, isProd } from "./core/env.ts"
import { startHostMetrics, stopHostMetrics } from "./core/host-metrics.ts"
import { startJobs, stopJobs } from "./core/jobs.ts"
import { logger } from "./core/logger.ts"
import { assertContract } from "./core/rpc.ts"
import { prepareSetup } from "./setup.ts"

assertContract()
if (env.AUTO_MIGRATE) await migrate()
await prepareSetup()

const server = serve({ fetch: app.fetch, hostname: env.API_HOST, port: env.API_PORT }, (info) =>
  logger.info(`API started: http://localhost:${info.port}`),
)
let active = 0
server.on("request", (_req: unknown, res: { once(event: "close", listener: () => void): unknown }) => {
  active++
  res.once("close", () => active--)
})
startJobs()
startHostMetrics()

let closing = false
async function shutdown() {
  if (closing) return
  closing = true
  stopHostMetrics()
  // Stop accepting connections and wait for running requests and jobs, but not for long: 25 seconds, or 1 in development
  setTimeout(() => process.exit(1), isProd ? 25_000 : 1_000).unref()
  server.close()
  const finished = async () => {
    while (active > 0) await new Promise((resolve) => setTimeout(resolve, 50))
  }
  await Promise.all([finished(), stopJobs()])
  // Browsers open connections ahead of time; one that never sent a request would otherwise block the exit
  if ("closeAllConnections" in server) server.closeAllConnections()
  await closeDb()
  process.exit(0)
}
process.on("SIGTERM", shutdown)
process.on("SIGINT", shutdown)
