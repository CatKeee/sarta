import path from "node:path"
import { brand } from "@app/config/brand"
// #if updates
import desktop from "@app/config/desktop.json" with { type: "json" }
// #endif
import { MakerSquirrel } from "@electron-forge/maker-squirrel"
import { MakerZIP } from "@electron-forge/maker-zip"
import { FusesPlugin } from "@electron-forge/plugin-fuses"
import { VitePlugin } from "@electron-forge/plugin-vite"
import type { ForgeConfig } from "@electron-forge/shared-types"
import { FuseV1Options, FuseVersion } from "@electron/fuses"
// #if updates
import { ElectronSparkle } from "electron-sparkle/electron-forge"
// #endif
import root from "../../package.json" with { type: "json" }

const icon = path.resolve(import.meta.dirname, "assets/icon")
/** Developer certificate name. Without it the app is signed ad hoc: it runs on this machine, but the system blocks it for others */
const identity = process.env.MAC_SIGN_IDENTITY || "-"
const official = identity !== "-"

export default {
  packagerConfig: {
    icon,
    name: brand.name,
    executableName: brand.name,
    appBundleId: brand.appId,
    appVersion: root.version,
    // Sparkle compares build numbers, so each release must increase it
    buildVersion: process.env.BUILD_NUMBER ?? "1",
    // #if login
    protocols: [{ name: brand.name, schemes: [brand.scheme] }],
    // #endif
    // Vite already bundles the main process and the UI, so node_modules isn't needed
    prune: false,
    ignore: (file) => !!file && !file.startsWith("/.vite") && file !== "/package.json",
    asar: true,
    osxSign: {
      identity,
      identityValidation: official,
      optionsForFile: () => ({
        hardenedRuntime: official,
        entitlements: ["com.apple.security.cs.allow-jit"],
        timestamp: official ? undefined : "none",
      }),
    },
    ...(process.env.APPLE_ID && {
      osxNotarize: {
        appleId: process.env.APPLE_ID,
        appleIdPassword: process.env.APPLE_PASSWORD!,
        teamId: process.env.APPLE_TEAM_ID!,
      },
    }),
  },
  // The version always comes from the root package.json
  hooks: { readPackageJson: async (_config, pkg) => ({ ...pkg, version: root.version }) },
  makers: [
    new MakerSquirrel({
      setupIcon: `${icon}.ico`,
      name: brand.appId.split(".").at(-1)!.replaceAll("-", "_"),
    }),
    new MakerZIP({}, ["darwin"]),
  ],
  plugins: [
    // #if updates
    ...(desktop.sparklePublicKey
      ? [
          new ElectronSparkle({
            SUFeedURL: `${desktop.serverUrl}/api/updates/stable/macos/${process.arch}/appcast.xml`,
            SUPublicEDKey: desktop.sparklePublicKey,
            SUEnableAutomaticChecks: false,
            SUAllowsAutomaticUpdates: false,
          }),
        ]
      : []),
    // #endif
    new VitePlugin({
      build: [
        { entry: { main: "src/main/index.ts" }, config: "vite.main.config.ts", target: "main" },
        { entry: { preload: "src/preload/index.ts" }, config: "vite.preload.config.ts", target: "preload" },
      ],
      renderer: [{ name: "main_window", config: "vite.renderer.config.ts" }],
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
      [FuseV1Options.GrantFileProtocolExtraPrivileges]: false,
    }),
  ],
} satisfies ForgeConfig
