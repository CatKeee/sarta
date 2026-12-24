// #if backend
import desktop from "@app/config/desktop.json" with { type: "json" }
// #endif
import { themeScript } from "@app/ui/theme/config"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

const connect = [
  "connect-src 'self'",
  // #if backend
  desktop.serverUrl,
  // #endif
].join(" ")
/** The first-paint theme script is a separate file because the content security policy forbids inline scripts */
const page = (): Plugin => {
  let dev = false
  return {
    name: "app-page",
    configResolved: (config) => void (dev = config.command === "serve"),
    configureServer: (server) =>
      void server.middlewares.use("/theme.js", (_req, res) =>
        res.setHeader("content-type", "text/javascript").end(themeScript()),
      ),
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "theme.js", source: themeScript() })
    },
    transformIndexHtml: (html) =>
      html.replace(
        "%CSP%",
        dev
          ? "default-src 'self' 'unsafe-inline' data: ws://localhost:* http://localhost:*"
          : `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; ${connect}`,
      ),
  }
}

export default defineConfig({
  // Forge keeps symlinks by default, which breaks pnpm's dependencies
  resolve: { preserveSymlinks: false },
  plugins: [react(), tailwindcss(), page()],
  server: { port: 1420, strictPort: true },
})
