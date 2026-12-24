import { Readable } from "node:stream"
import type { ReadableStream as NodeStream } from "node:stream/web"
import { UploadPurpose } from "@app/contract/modules/files"
// #if users
import { uploadPurposes } from "@app/contract/modules/files"
// #endif
import { Hono, type Context } from "hono"
import type { AppEnv } from "../../app.ts"
import { recordAudit } from "../../core/audit.ts"
import { appError, found } from "../../core/errors.ts"
// #if users
import { rateLimit } from "../../core/rate-limit.ts"
import { appUsers } from "../../core/rpc.ts"
// #endif
import { requireStaff } from "../../core/rpc.ts"
import { serveFile } from "../../core/serve-file.ts"
import { fileUrl, getFile, saveFile, type SaveOptions } from "../../core/storage.ts"

/** The request body is the file itself, described by ?name=a.png&purpose=image&public=1 */
async function receive(c: Context<AppEnv>, owner: Pick<SaveOptions, "staffId" | "userId">) {
  const name = c.req.query("name")
  const purpose = UploadPurpose.safeParse(c.req.query("purpose") ?? "file")
  const size = Number(c.req.header("content-length"))
  if (!name || !purpose.success || !c.req.raw.body || !Number.isInteger(size) || size <= 0)
    throw appError("BAD_REQUEST")
  // #if users
  if (owner.userId && !uploadPurposes[purpose.data].app) throw appError("FORBIDDEN")
  // #endif
  const file = await saveFile(Readable.fromWeb(c.req.raw.body as NodeStream), {
    ...owner,
    name,
    size,
    mime: c.req.header("content-type")?.split(";")[0]?.trim() || "application/octet-stream",
    purpose: purpose.data,
    public: c.req.query("public") === "1",
  })
  const { id, mime, public: isPublic, createdAt } = file
  return {
    id,
    name: file.name,
    mime,
    size,
    public: isPublic,
    purpose: file.purpose,
    url: fileUrl(file),
    createdAt,
  }
}

export const routes = new Hono<AppEnv>()
  .post("/api/admin/files", async (c) => {
    const staff = await requireStaff(c.get("headers"), "file:create")
    const file = await receive(c, { staffId: staff.id })
    await recordAudit({
      context: { ip: c.get("ip"), requestId: c.get("requestId") },
      target: file.name,
      staff,
      action: "files.upload",
      input: { size: file.size, mime: file.mime, purpose: file.purpose },
    })
    return c.json(file)
  })
  // #if users
  // Website users: only purposes marked app in the contract
  .post("/api/app/files", async (c) => {
    const user = await appUsers.resolve?.(c.get("headers"))
    if (!user) throw appError("UNAUTHORIZED")
    await rateLimit(`upload:${user.id}`, 30, 3600)
    return c.json(await receive(c, { userId: user.id }))
  })
  // #endif
  .get("/api/files/:id", async (c) => {
    const file = found(await getFile(c.req.param("id")))
    if (!file.public) {
      let allowed = false
      // #if users
      // People can always open what they uploaded themselves
      allowed = !!file.userId && (await appUsers.resolve?.(c.get("headers")))?.id === file.userId
      // #endif
      if (!allowed) await requireStaff(c.get("headers"), "file:read")
    }
    return serveFile(c, file, {
      cache: file.public ? "public, max-age=86400" : "private, max-age=300",
      download: c.req.query("download") === "1",
    })
  })
