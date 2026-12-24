# Releasing the desktop app

## Before the first release

1. Set the production `serverUrl` in `packages/config/desktop.json`. It is also the update address.
2. Check `appId` in `packages/config/brand.ts`. It can't change after the first release.
3. Replace the icons.
<!-- #if tauri -->
   Tauri: `pnpm --filter @app/desktop-tauri tauri icon path-to-image` (a 1024×1024 PNG).
<!-- #endif -->
<!-- #if electron -->
   Electron: replace `icon.icns`, `icon.ico` and `icon.png` in `apps/desktop-electron/assets/`.
<!-- #endif -->
4. Run `pnpm desktop:keys` to create the update signing key. Commit the public key. **The private key is in `.env.release`; keep another copy.** If it is lost, installed apps can never update themselves again.
5. Set `RELEASE_TOKEN` (at least 32 characters) in the server's `.env`, and the same value in your local `.env.release`.

## Every release

1. Change `version` in the root `package.json`.
2. Run `pnpm desktop:release` on each operating system. It builds the version for that system and uploads it as a draft. Files for the same version share one draft.
3. Under Releases in the console, write the release notes, set the rollout percentage and publish.

Add `--channel=beta` to release to the beta channel. If something is wrong, withdraw the release in the console and nobody else will receive it. Those who already updated need a fix with a higher version number.

## System signing

The update signature proves the package wasn't tampered with; system signing makes the operating system trust it. You need both. Without system signing you can still build, but the system blocks the app for people who download it.

**macOS**: needs an Apple developer account and a "Developer ID Application" certificate. Set in `.env.release`:

```ini
<!-- #if tauri -->
APPLE_SIGNING_IDENTITY=Developer ID Application: Company Name (TEAMID)
<!-- #endif -->
<!-- #if electron -->
MAC_SIGN_IDENTITY=Developer ID Application: Company Name (TEAMID)
<!-- #endif -->
APPLE_ID=your Apple account
APPLE_PASSWORD=app-specific password
APPLE_TEAM_ID=TEAMID
```

**Windows**: needs a code signing certificate or a cloud signing service. Follow the provider's instructions to add it to the build configuration.

## Testing updates

After any change to update-related code, go through it for real: install the old version → publish a new one → choose "Check for updates" in the old version → confirm that after the restart the version changed and the data is still there.
