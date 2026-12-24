# Desktop app

The UI is in `packages/desktop-ui`; the shell only provides system features. The UI talks to it through `packages/desktop-ui/src/bridge.ts` and never imports Tauri or Electron directly.

**Adding a system feature**
1. Declare the method in `bridge.ts`.
<!-- #if tauri -->
2. Tauri: write and register the command in `apps/desktop-tauri/src-tauri/src/lib.rs`, and connect it in `apps/desktop-tauri/src/main.ts`. If it uses a plugin, also edit `apps/desktop-tauri/src-tauri/capabilities/default.json`.
<!-- #endif -->
<!-- #if electron -->
2. Electron: add the method name in `apps/desktop-electron/src/shared.ts` and implement it in `apps/desktop-electron/src/main/ipc.ts`.
<!-- #endif -->

**Conventions**
- The shell validates every argument from the UI: paths stay within allowed directories, external links are http(s) only. Never offer methods like "run any command" or "read any file".
- The UI loads no remote code, and the content security policy and sandbox are never loosened.
- The app identifier (`appId`) can't change after release, or it becomes a different app.
<!-- #if electron -->
- Local data uses `apps/desktop-electron/src/main/store.ts`: append schema changes to the end of `migrations` and never edit old ones; use `setSecret` for sensitive values. Run heavy work in a child process so the main process stays responsive.
<!-- #endif -->
<!-- #if login -->
- Sign-in happens in the system browser, which returns to the app with a one-time code. Tokens are only kept in the system keychain, never in localStorage.
<!-- #endif -->
<!-- #if updates -->
- The version comes from the root `package.json`. Release steps are in `docs/desktop-release.md`. If the update signing key is lost, installed apps can never update themselves again.
<!-- #endif -->
<!-- #if !updates -->
- The template has no auto-update here. If you need it, set up an update server first, then follow the shell's official documentation.
<!-- #endif -->
