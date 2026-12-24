import { Readable } from "node:stream"
import type { ReadableStream as NodeStream } from "node:stream/web"
import { admin } from "@app/contract/modules/releases"
import { Hono } from "hono"
import type { AppEnv } from "../../app.ts"
import { safeEqual } from "../../core/crypto.ts"
import { env } from "../../core/env.ts"
import { appError } from "../../core/errors.ts"
import { rateLimit } from "../../core/rate-limit.ts"
import { serveFile } from "../../core/serve-file.ts"
import { deleteFile, saveFile } from "../../core/storage.ts"
import {
  addArtifact,
  countDownload,
  draftFor,
  findDownload,
  latestRelease,
  type Arch,
  type Kind,
  type Platform,
} from "./releases.service.ts"

/** Update feed: /api/updates/stable/macos/arm64/<manifest>, optionally with ?cid=<client id> for staged rollout */
const platforms: Record<string, Platform> = {
  macos: "macos",
  darwin: "macos",
  windows: "windows",
  win32: "windows",
  linux: "linux",
}
const arches: Record<string, Arch> = { x64: "x64", x86_64: "x64", arm64: "arm64", aarch64: "arm64" }
const xml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`)
// Update manifests need absolute URLs; projects without a website use the console address
const absolute = (url: string) => `${env.PUBLIC_API_URL || env.ADMIN_URL}${url}`

async function find(params: Record<string, string>, kind: Kind, clientId?: string) {
  const platform = platforms[params.platform!]
  const arch = arches[params.arch!]
  if (!platform || !arch || !["stable", "beta"].includes(params.channel!)) throw appError("NOT_FOUND")
  return latestRelease(params.channel as "stable" | "beta", { platform, arch, kind, clientId })
}

const Upload = admin.addArtifact["~orpc"].inputSchema!.omit({ id: true, fileId: true })
const Version = admin.create["~orpc"].inputSchema!.pick({ version: true, channel: true })

export const routes = new Hono<AppEnv>()
  // CI uploads: the body is the file, added to the draft of the same version. A person always decides when to publish
  .post("/api/releases/upload", async (c) => {
    await rateLimit(`release-upload:${c.get("ip")}`, 60, 300)
    const token = c.req.header("authorization")?.replace(/^Bearer /, "") ?? ""
    if (!env.RELEASE_TOKEN || !safeEqual(token, env.RELEASE_TOKEN)) throw appError("UNAUTHORIZED")
    const query = c.req.query()
    const version = Version.safeParse(query)
    const artifact = Upload.safeParse(query)
    const size = Number(c.req.header("content-length"))
    if (!version.success || !artifact.success || !query.name || !c.req.raw.body || !(size > 0))
      throw appError("BAD_REQUEST")
    const draft = await draftFor(version.data)
    const file = await saveFile(Readable.fromWeb(c.req.raw.body as NodeStream), {
      name: query.name,
      mime: "application/octet-stream",
      size,
      public: false,
    })
    try {
      await addArtifact({ ...artifact.data, id: draft.id, fileId: file.id })
    } catch (error) {
      await deleteFile(file.id)
      throw error
    }
    return c.json({ releaseId: draft.id })
  })
  // Tauri updater: 204 when there is no update
  .get("/api/updates/:channel/:platform/:arch/latest.json", async (c) => {
    const hit = await find(c.req.param(), "tauri", c.req.query("cid"))
    c.header("cache-control", "no-cache")
    if (!hit?.artifact) return c.body(null, 204)
    return c.json({
      version: hit.release.version,
      notes: hit.release.notes,
      pub_date: hit.release.publishedAt!.toISOString(),
      url: absolute(hit.artifact.url),
      signature: hit.artifact.signature,
    })
  })
  // Sparkle (macOS, used by the Electron template)
  .get("/api/updates/:channel/:platform/:arch/appcast.xml", async (c) => {
    const hit = await find(c.req.param(), "sparkle", c.req.query("cid"))
    const item = hit?.artifact
      ? `<item><title>${xml(hit.release.version)}</title><sparkle:version>${xml(hit.artifact.build)}</sparkle:version><sparkle:shortVersionString>${xml(hit.release.version)}</sparkle:shortVersionString><pubDate>${hit.release.publishedAt!.toUTCString()}</pubDate><description sparkle:format="plain-text">${xml(hit.release.notes)}</description><enclosure url="${xml(absolute(hit.artifact.url))}" length="${hit.artifact.size}" type="application/octet-stream" sparkle:edSignature="${xml(hit.artifact.signature)}"/></item>`
      : ""
    return c.body(
      `<?xml version="1.0" encoding="utf-8"?>\n<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle"><channel><title>Updates</title>${item}</channel></rss>`,
      200,
      { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "no-cache" },
    )
  })
  // Squirrel.Windows: the manifest can only hold file names, which the client downloads from the same directory
  .get("/api/updates/:channel/:platform/:arch/RELEASES", async (c) => {
    const hit = await find(c.req.param(), "squirrel", c.req.query("cid"))
    if (!hit?.artifact) throw appError("NOT_FOUND")
    return c.text(`${hit.artifact.sha1} ${hit.artifact.name} ${hit.artifact.size}\r\n`, 200, {
      "cache-control": "no-cache",
    })
  })
  .get("/api/updates/:channel/:platform/:arch/:file", async (c) => {
    const hit = await find(c.req.param(), "squirrel", c.req.query("cid"))
    if (!hit?.artifact || hit.artifact.name !== c.req.param("file")) throw appError("NOT_FOUND")
    return c.redirect(hit.artifact.url)
  })
  .get("/api/releases/download/:id", async (c) => {
    const file = await findDownload(c.req.param("id"))
    // Follow-up requests of a resumed download aren't counted again
    if (!c.req.header("range") || c.req.header("range")!.startsWith("bytes=0-"))
      await countDownload(c.req.param("id"))
    return serveFile(c, file, { cache: "public, max-age=3600", download: true })
  })
