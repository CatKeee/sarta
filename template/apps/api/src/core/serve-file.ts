import { Readable } from "node:stream"
import type { Context } from "hono"
import { readFile, type StoredFile } from "./storage.ts"

/** Only these types may open in the browser. HTML, SVG and the rest are downloaded, so uploaded scripts can't run on our origin */
const INLINE = /^(image\/(png|jpeg|gif|webp|avif)|video\/|audio\/|application\/pdf$|text\/plain$)/

/** Streams a file, with support for resuming and video seeking */
export async function serveFile(
  c: Context,
  file: StoredFile,
  options: { cache?: string; download?: boolean } = {},
) {
  const headers: Record<string, string> = {
    "content-type": file.mime,
    "content-disposition": `${!options.download && INLINE.test(file.mime) ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    "content-security-policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'",
    "x-content-type-options": "nosniff",
    "accept-ranges": "bytes",
    "cache-control": options.cache ?? "private, max-age=3600",
    etag: `"${file.sha256 || file.id}"`,
  }
  if (c.req.header("if-none-match") === headers.etag) return new Response(null, { status: 304, headers })
  const match = /^bytes=(\d*)-(\d*)$/.exec(c.req.header("range") ?? "")
  if (match && (match[1] || match[2]) && file.size > 0) {
    const start = match[1] ? Number(match[1]) : Math.max(0, file.size - Number(match[2]))
    const end = match[1] && match[2] ? Math.min(Number(match[2]), file.size - 1) : file.size - 1
    if (start > end)
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${file.size}` } })
    const body = await readFile(file, { start, end })
    return new Response(Readable.toWeb(body) as ReadableStream, {
      status: 206,
      headers: {
        ...headers,
        "content-range": `bytes ${start}-${end}/${file.size}`,
        "content-length": String(end - start + 1),
      },
    })
  }
  return new Response(Readable.toWeb(await readFile(file)) as ReadableStream, {
    headers: { ...headers, "content-length": String(file.size) },
  })
}
