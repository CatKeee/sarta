import { app, ipcMain } from "electron"
import { methods, type Methods } from "../shared.ts"
// #if login
import { getSecret, setSecret } from "./store.ts"
// #endif
// #if updates
import { checkUpdate, installUpdate } from "./updates.ts"
// #endif
import { isAppUrl, openExternal } from "./window.ts"

const handlers: Methods = {
  info: async () => ({
    version: app.getVersion(),
    platform: process.platform === "darwin" ? "macos" : process.platform === "win32" ? "windows" : "linux",
    packaged: app.isPackaged,
  }),
  openExternal,
  // #if login
  getToken: () => getSecret("session"),
  setToken: (token) => setSecret("session", token),
  // #endif
  // #if updates
  checkUpdate,
  installUpdate,
  // #endif
}

export function registerIpc() {
  for (const name of methods)
    ipcMain.handle(name, (event, ...args) => {
      if (!event.senderFrame || !isAppUrl(event.senderFrame.url)) throw new Error("FORBIDDEN")
      return (handlers[name] as (...args: unknown[]) => unknown)(...args)
    })
}
