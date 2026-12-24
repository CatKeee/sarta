import { contextBridge, ipcRenderer } from "electron"
// #if login
import { DEEP_LINK } from "../shared.ts"
// #endif
import { methods } from "../shared.ts"

const bridge = Object.fromEntries(
  methods.map((name) => [name, (...args: unknown[]) => ipcRenderer.invoke(name, ...args)]),
)
contextBridge.exposeInMainWorld("desktop", {
  ...bridge,
  // #if login
  onDeepLink(handler: (url: string) => void) {
    const listener = (_event: unknown, url: string) => handler(url)
    ipcRenderer.on(DEEP_LINK, listener)
    return () => void ipcRenderer.off(DEEP_LINK, listener)
  },
  // #endif
})
