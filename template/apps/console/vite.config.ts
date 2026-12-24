import { connect } from "node:net"
import path from "node:path"
import { brand } from "@app/config/brand"
import { themeScript } from "@app/ui/theme/config"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const api = process.env.API_ORIGIN ?? "http://localhost:3001"

/** Saving API code restarts it for a moment. Hold requests until it is back instead of showing an error page */
async function apiReady() {
  const { hostname, port, protocol } = new URL(api)
  for (let i = 0; i < 50; i++) {
    const ready = await new Promise<boolean>((resolve) => {
      const socket = connect(Number(port || (protocol === "https:" ? 443 : 80)), hostname, () => {
        socket.destroy()
        resolve(true)
      })
      socket.on("error", () => resolve(false))
    })
    if (ready) return
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

export default defineConfig({
  plugins: [
    tanstackRouter(),
    react(),
    tailwindcss(),
    {
      name: "wait-for-api",
      configureServer(server) {
        server.middlewares.use("/api", (_req, _res, next) => void apiReady().then(() => next()))
      },
    },
    {
      name: "app-html",
      transformIndexHtml: () => [
        { tag: "title", children: brand.name, injectTo: "head" },
        { tag: "script", children: themeScript(), injectTo: "head-prepend" },
      ],
    },
  ],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  server: { port: 5173, strictPort: true, proxy: { "/api": { target: api, xfwd: true } } },
})
