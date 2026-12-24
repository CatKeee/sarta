// #if login
import path from "node:path"
import { brand } from "@app/config/brand"
// #endif
import { app, BrowserWindow } from "electron"
import started from "electron-squirrel-startup"
// #if login
import { DEEP_LINK } from "../shared.ts"
// #endif
import { registerIpc } from "./ipc.ts"
import { applySecurity, openMainWindow, serveRenderer } from "./window.ts"

// #if login
const isDeepLink = (value: string) => value.startsWith(`${brand.scheme}://`)
/** When a deep link launches the app there is no window yet; hand it over once the UI has loaded */
function deliver(url: string) {
  if (!app.isReady()) return void app.whenReady().then(() => deliver(url))
  const { webContents } = openMainWindow()
  const send = () => webContents.send(DEEP_LINK, url)
  if (webContents.isLoading()) webContents.once("did-finish-load", send)
  else send()
}

// #endif
// started: special launch while Windows installs or uninstalls; exits after handling shortcuts
if (started || !app.requestSingleInstanceLock()) app.quit()
else {
  // #if login
  if (app.isPackaged) app.setAsDefaultProtocolClient(brand.scheme)
  else app.setAsDefaultProtocolClient(brand.scheme, process.execPath, [path.resolve(process.argv[1] ?? ".")])

  app.on("open-url", (event, url) => {
    event.preventDefault()
    if (isDeepLink(url)) deliver(url)
  })
  // #endif
  // #if login
  app.on("second-instance", (_event, argv) => {
    openMainWindow()
    const url = argv.find(isDeepLink)
    if (url) deliver(url)
  })
  // #endif
  // #if !login
  //~ app.on("second-instance", () => void openMainWindow())
  // #endif
  app.on("window-all-closed", () => process.platform !== "darwin" && app.quit())

  void app.whenReady().then(() => {
    applySecurity()
    serveRenderer()
    registerIpc()
    openMainWindow()
    // #if login
    const url = process.argv.find(isDeepLink)
    if (url) deliver(url)
    // #endif
    app.on("activate", () => BrowserWindow.getAllWindows().length === 0 && openMainWindow())
  })
}
