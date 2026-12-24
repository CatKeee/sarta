// Desktop releases:
//   pnpm desktop:keys      run once before the first release to create the update signing key
//   pnpm desktop:release   build the installer for this system, and upload it as a draft when RELEASE_TOKEN is set
//   --channel=beta releases to the beta channel; --skip-build only uploads what is already built
import { spawnSync } from "node:child_process"
import { createPrivateKey, generateKeyPairSync, sign } from "node:crypto"
import {
  existsSync,
  globSync,
  mkdirSync,
  openAsBlob,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const read = (file) => JSON.parse(readFileSync(path.join(root, file), "utf8"))
const app = globSync("apps/desktop*", { cwd: root }).filter(
  (d) => !process.env.DESKTOP_APP || d.endsWith(process.env.DESKTOP_APP),
)[0]
if (!app) throw new Error("This project has no desktop app")
const dir = path.join(root, app)
const tauri = existsSync(path.join(dir, "src-tauri"))
const envFile = path.join(root, ".env.release")
if (existsSync(envFile)) process.loadEnvFile(envFile)
const env = process.env
const flag = (name) => process.argv.find((a) => a.startsWith(`--${name}`))
const fail = (message) => {
  console.error(message)
  process.exit(1)
}
const run = (args, extra = {}) => {
  const result = spawnSync("pnpm", args, {
    cwd: dir,
    stdio: "inherit",
    env: { ...env, ...extra },
    shell: process.platform === "win32",
  })
  if (result.status !== 0) fail(`Command failed: pnpm ${args.join(" ")}`)
}
/** Builds the macOS disk image with system tools, so no native dependencies are needed */
function makeDmg() {
  const [bundle] = globSync("out/*-darwin-*/*.app", { cwd: dir }).map((f) => path.join(dir, f))
  const staging = path.join(dir, "out/dmg")
  rmSync(staging, { recursive: true, force: true })
  mkdirSync(staging)
  // ditto keeps the signature intact
  const steps = [
    ["ditto", bundle, path.join(staging, path.basename(bundle))],
    ["ln", "-s", "/Applications", path.join(staging, "Applications")],
    [
      "hdiutil",
      "create",
      "-ov",
      "-quiet",
      "-format",
      "UDZO",
      "-volname",
      path.basename(bundle, ".app"),
      "-srcfolder",
      staging,
      path.join(dir, `out/make/${path.basename(bundle, ".app")}-${version}-${arch}.dmg`),
    ],
  ]
  for (const [command, ...args] of steps)
    if (spawnSync(command, args, { stdio: "inherit" }).status !== 0) fail(`Command failed: ${command}`)
  rmSync(staging, { recursive: true })
}
/** Puts the fixed PKCS#8 header in front of an Ed25519 private key seed */
const sparkleKey = (seed) =>
  createPrivateKey({
    key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(seed, "base64")]),
    format: "der",
    type: "pkcs8",
  })

if (process.argv[2] === "keys") {
  const config = read("packages/config/desktop.json")
  const field = tauri ? "tauriPublicKey" : "sparklePublicKey"
  // With a new key, installed versions would never receive updates again, so don't allow overwriting
  if (config[field] || env.DESKTOP_SIGNING_KEY)
    fail(
      "A signing key already exists. Replacing it means older versions can no longer update. If you really need to, delete it by hand first.",
    )
  let secret
  if (tauri) {
    const file = path.join(root, "desktop-signing.tmp")
    run(
      ["exec", "tauri", "signer", "generate", "--ci", "-p", '""', "-w", file].map((a) =>
        a === '""' ? "" : a,
      ),
    )
    secret = readFileSync(file, "utf8").trim()
    config[field] = readFileSync(`${file}.pub`, "utf8").trim()
    rmSync(file)
    rmSync(`${file}.pub`)
  } else {
    const { publicKey, privateKey } = generateKeyPairSync("ed25519")
    secret = privateKey.export({ format: "der", type: "pkcs8" }).subarray(-32).toString("base64")
    config[field] = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("base64")
  }
  writeFileSync(path.join(root, "packages/config/desktop.json"), `${JSON.stringify(config, null, 2)}\n`)
  writeFileSync(
    envFile,
    `${existsSync(envFile) ? readFileSync(envFile, "utf8") : ""}DESKTOP_SIGNING_KEY=${secret}\n`,
    { mode: 0o600 },
  )
  console.log(
    "The public key is now in packages/config/desktop.json, the private key in .env.release (never committed).\nKeep a copy of .env.release somewhere safe: without it, installed apps can no longer update themselves.",
  )
  process.exit(0)
}

const { version } = read("package.json")
const { serverUrl } = read("packages/config/desktop.json")
const platform = { darwin: "macos", win32: "windows", linux: "linux" }[process.platform]
const arch = process.arch
const build = String(Math.floor(Date.now() / 60_000))
const key = env.DESKTOP_SIGNING_KEY
if (!key) fail("No signing key. Run pnpm desktop:keys first")

const buildFile = path.join(dir, tauri ? "src-tauri/target/build-number" : "out/build-number")
const skipBuild = flag("skip-build")
if (!skipBuild) {
  if (tauri) {
    rmSync(path.join(dir, "src-tauri/target/release/bundle"), { recursive: true, force: true })
    // Development needs no signature, so update settings are only added for releases
    const override = path.join(dir, "src-tauri/target/release.conf.json")
    mkdirSync(path.dirname(override), { recursive: true })
    writeFileSync(
      override,
      JSON.stringify({
        bundle: { createUpdaterArtifacts: true },
        plugins: { updater: { pubkey: read("packages/config/desktop.json").tauriPublicKey } },
      }),
    )
    run(["exec", "tauri", "build", "--config", override], {
      TAURI_SIGNING_PRIVATE_KEY: key,
      TAURI_SIGNING_PRIVATE_KEY_PASSWORD: "",
    })
  } else {
    rmSync(path.join(dir, "out/make"), { recursive: true, force: true })
    run(["run", "make"], { BUILD_NUMBER: build })
    if (platform === "macos") makeDmg()
  }
  writeFileSync(buildFile, build)
}
const buildNumber = readFileSync(buildFile, "utf8")

const find = (pattern) => globSync(pattern, { cwd: dir }).map((f) => path.join(dir, f))
const artifacts = tauri
  ? [
      ...find(
        "src-tauri/target/release/bundle/{dmg/*.dmg,nsis/*-setup.exe,appimage/*.AppImage,deb/*.deb}",
      ).map((file) => ({ file, kind: "installer" })),
      ...find(
        "src-tauri/target/release/bundle/{macos/*.app.tar.gz,nsis/*-setup.exe,appimage/*.AppImage}",
      ).map((file) => ({ file, kind: "tauri", signature: readFileSync(`${file}.sig`, "utf8").trim() })),
    ]
  : [
      ...find("out/make/**/{*.dmg,*Setup.exe}").map((file) => ({ file, kind: "installer" })),
      ...find("out/make/zip/**/*.zip").map((file) => ({
        file,
        kind: "sparkle",
        build: buildNumber,
        signature: sign(null, readFileSync(file), sparkleKey(key)).toString("base64"),
      })),
      ...find("out/make/**/*-full.nupkg").map((file) => ({ file, kind: "squirrel" })),
    ]
if (!artifacts.length) fail("No build output found")
for (const { file, kind } of artifacts)
  console.log(
    `${kind.padEnd(10)} ${path.relative(root, file)}  ${(statSync(file).size / 1048576).toFixed(1)} MB`,
  )

if (!env.RELEASE_TOKEN) {
  console.log(
    "\nRELEASE_TOKEN is not set, so nothing was uploaded. You can add these files by hand under Releases in the console.",
  )
  process.exit(0)
}
const channel = flag("channel=")?.split("=")[1] ?? "stable"
const origin = env.RELEASE_SERVER ?? serverUrl
for (const { file, kind, signature = "", build = "" } of artifacts) {
  const query = new URLSearchParams({
    version,
    channel,
    platform,
    arch,
    kind,
    signature,
    build,
    name: path.basename(file).replaceAll(" ", "-"),
  })
  const response = await fetch(`${origin}/api/releases/upload?${query}`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.RELEASE_TOKEN}` },
    body: await openAsBlob(file),
  })
  if (!response.ok) fail(`Upload failed: ${path.basename(file)} ${response.status} ${await response.text()}`)
}
console.log(
  `\nUploaded to draft ${version} (${channel}) on ${origin}. Review and publish it under Releases in the console.`,
)
