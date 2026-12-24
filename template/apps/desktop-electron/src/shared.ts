import type { DesktopBridge } from "@app/desktop-ui/bridge"

/** Methods the main process exposes to the UI. To add one: declare it in bridge.ts, implement it in main/ipc.ts */
// #if login
export type Methods = Omit<DesktopBridge, "onDeepLink">
// #endif
// #if !(login)
//~ export type Methods = DesktopBridge
// #endif
export const methods = [
  "info",
  "openExternal",
  // #if login
  "getToken",
  "setToken",
  // #endif
  // #if updates
  "checkUpdate",
  "installUpdate",
  // #endif
] as const satisfies (keyof Methods)[]
// #if login
export const DEEP_LINK = "deep-link"
// #endif
