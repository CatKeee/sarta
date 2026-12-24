import { readFile } from "node:fs/promises"
import path from "node:path"
import { app, BrowserWindow, protocol, session, shell } from "electron"

const ORIGIN = "app://bundle"
const root = path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}`)
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".json": "application/json",
}

// Must be declared before the app is ready. A custom protocol instead of file:// gives the UI a fixed origin and no access to other local files
protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
])
export function serveRenderer() {
  protocol.handle("app", async (request) => {
    const url = new URL(request.url)
    const file = path.normalize(
      path.join(root, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)),
    )
    if (url.host !== "bundle" || !file.startsWith(root + path.sep)) return new Response(null, { status: 404 })
    try {
      return new Response(new Uint8Array(await readFile(file)), {
        headers: { "content-type": types[path.extname(file)] ?? "application/octet-stream" },
      })
    } catch {
      return new Response(null, { status: 404 })
    }
  })
}

const pageOrigin = MAIN_WINDOW_VITE_DEV_SERVER_URL ? new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL).origin : ORIGIN
/** Chromium returns "null" as URL.origin for custom protocols, so compare by prefix */
export const isAppUrl = (url: string) => url === pageOrigin || url.startsWith(`${pageOrigin}/`)

export async function openExternal(url: string) {
  if (!/^https?:\/\//.test(url)) throw new Error("INVALID_URL")
  await shell.openExternal(url)
}

/** The page can't navigate away or open windows; external links open in the system browser */
export function applySecurity() {
  app.on("web-contents-created", (_event, contents) => {
    contents.on("will-navigate", (event, url) => !isAppUrl(url) && event.preventDefault())
    contents.setWindowOpenHandler(({ url }) => {
      openExternal(url).catch(() => {})
      return { action: "deny" }
    })
  })
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(permission === "clipboard-sanitized-write"),
  )
}

let main: BrowserWindow | undefined
export const mainWindow = () => main
export function openMainWindow() {
  if (main) {
    if (main.isMinimized()) main.restore()
    main.show()
    main.focus()
    return main
  }
  const window = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 640,
    minHeight: 480,
    show: false,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), sandbox: true, contextIsolation: true },
  })
  main = window
  window.once("ready-to-show", () => window.show())
  window.once("closed", () => (main = undefined))
  void window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL ?? `${ORIGIN}/`)
  return window
}
