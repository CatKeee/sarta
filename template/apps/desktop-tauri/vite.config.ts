import { themeScript } from "@app/ui/theme/config"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

/** The first-paint theme script is a separate file because the content security policy forbids inline scripts */
const theme = (): Plugin => ({
  name: "theme-script",
  configureServer: (server) =>
    void server.middlewares.use("/theme.js", (_req, res) =>
      res.setHeader("content-type", "text/javascript").end(themeScript()),
    ),
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "theme.js", source: themeScript() })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), theme()],
  clearScreen: false,
  server: { port: 1420, strictPort: true, watch: { ignored: ["**/src-tauri/**"] } },
})
