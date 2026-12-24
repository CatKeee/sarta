import { mount } from "@app/desktop-ui"
import type { DesktopBridge } from "@app/desktop-ui/bridge"
import { invoke } from "@tauri-apps/api/core"
// #if login
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link"
// #endif
import { openUrl } from "@tauri-apps/plugin-opener"

/** Matches the commands in src-tauri/src/lib.rs */
const bridge: DesktopBridge = {
  info: () => invoke("info"),
  openExternal: (url) => openUrl(url),
  // #if login
  getToken: () => invoke("get_token"),
  setToken: (token) => invoke("set_token", { token }),
  onDeepLink(handler) {
    const seen = new Set<string>()
    const emit = (urls: string[] | null) =>
      urls?.forEach((url) => !seen.has(url) && (seen.add(url), handler(url)))
    void getCurrent().then(emit)
    const stop = onOpenUrl(emit)
    return () => void stop.then((off) => off())
  },
  // #endif
  // #if updates
  checkUpdate: () => invoke("check_update"),
  installUpdate: () => invoke("install_update"),
  // #endif
}
mount(bridge)
