/**
 * The only interface between the UI and the shell. Tauri and Electron each implement it; the UI never uses a shell's API directly,
 * so switching shells leaves the UI untouched. For a new native capability, add a method here first, then implement it in the shell.
 */
export interface DesktopBridge {
  info(): Promise<{ version: string; platform: "macos" | "windows" | "linux"; packaged: boolean }>
  /** Opens in the system browser; http(s) only */
  openExternal(url: string): Promise<void>
  // #if login
  /** Login token, kept in the system keychain */
  getToken(): Promise<string | null>
  setToken(token: string | null): Promise<void>
  /** Links that return to the app after signing in through the browser. Returns an unsubscribe function */
  onDeepLink(handler: (url: string) => void): () => void
  // #endif
  // #if updates
  /** null when there is no update; throws when this environment can't auto-update */
  checkUpdate(): Promise<{ version: string; notes: string } | null>
  /** Download, install and restart */
  installUpdate(): Promise<void>
  // #endif
}
