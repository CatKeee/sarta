// Another way to deploy manually: pm2 start deploy/pm2.config.cjs && pm2 save
const path = require("node:path")
const root = path.resolve(__dirname, "..")
process.loadEnvFile(path.join(root, ".env"))

const app = (name, cwd, script, env) => ({
  name,
  cwd: path.join(root, cwd),
  script,
  kill_timeout: 40_000,
  env: { ...process.env, NODE_ENV: "production", ...env },
})

module.exports = {
  apps: [
    app("app-api", "apps/api", "src/main.ts", {
      API_HOST: "127.0.0.1",
      DATA_DIR: process.env.DATA_DIR || path.join(root, "data"),
    }),
    // #if web
    app("app-web", "apps/web/.next/standalone", "apps/web/server.js", {
      PORT: "3000",
      HOSTNAME: "localhost",
      API_ORIGIN: "http://127.0.0.1:3001",
    }),
    // #endif
    // #if docs-site
    app("app-docs", "apps/docs/.next/standalone", "apps/docs/server.js", {
      PORT: "3002",
      HOSTNAME: "localhost",
    }),
    // #endif
  ],
}
