import desktop from "@app/config/desktop.json" with { type: "json" }
import { app, autoUpdater, systemPreferences } from "electron"
import { updater } from "electron-sparkle"
import { clientId } from "./store.ts"

const platform = process.platform === "darwin" ? "macos" : "windows"
const base = `${desktop.serverUrl}/api/updates/stable/${platform}/${process.arch}`
const supported = () =>
  app.isPackaged &&
  (process.platform === "win32" || (process.platform === "darwin" && !!desktop.sparklePublicKey))
const query = () => `cid=${clientId()}`

/** Only tells the UI whether a new version exists; Sparkle / Squirrel download, verify and install it */
export async function checkUpdate() {
  if (!supported()) throw new Error("UPDATES_UNAVAILABLE")
  const file = platform === "macos" ? "appcast.xml" : "RELEASES"
  const response = await fetch(`${base}/${file}?${query()}`)
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const text = await response.text()
  const unescape = (s: string) => s.replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
  const version =
    platform === "macos"
      ? /shortVersionString>([^<]+)</.exec(text)?.[1]
      : /-(\d+\.\d+\.\d+[^\s]*)-full\.nupkg/.exec(text)?.[1]
  const notes = unescape(/<description[^>]*>([^<]*)</.exec(text)?.[1] ?? "")
  return version && newer(unescape(version), app.getVersion()) ? { version: unescape(version), notes } : null
}

/** Compares major, minor and patch only; a prerelease is lower than the final version of the same number */
export function newer(a: string, b: string): boolean {
  const parse = (v: string) => [...v.split("-")[0]!.split(".").map(Number), v.includes("-") ? 0 : 1]
  const [x, y] = [parse(a), parse(b)]
  for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i]! > y[i]!
  return false
}

export async function installUpdate(): Promise<void> {
  if (!(await checkUpdate())) throw new Error("NO_UPDATE")
  if (platform === "macos") {
    systemPreferences.setUserDefault("SUFeedURL", "string", `${base}/appcast.xml?${query()}`)
    await updater.start()
    // Sparkle brings its own progress and "install and restart" windows
    updater.checkForUpdates()
    return
  }
  autoUpdater.setFeedURL({ url: `${base}?${query()}` })
  await new Promise<void>((resolve, reject) => {
    autoUpdater.once("update-downloaded", () => resolve())
    autoUpdater.once("update-not-available", () => reject(new Error("NO_UPDATE")))
    autoUpdater.once("error", reject)
    autoUpdater.checkForUpdates()
  })
  autoUpdater.quitAndInstall()
}
