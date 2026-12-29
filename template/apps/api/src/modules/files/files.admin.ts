import { and, count, desc, eq, like, not, or } from "drizzle-orm"
import { contains, countRows, db, paginate, within } from "../../core/db/index.ts"
import { files, staff } from "../../core/db/schema.ts"
import { env } from "../../core/env.ts"
import { found } from "../../core/errors.ts"
import { os, staffOf } from "../../core/rpc.ts"
import {
  assertUnused,
  completeUpload,
  createUpload,
  deleteFile,
  directUpload,
  fileUrl,
  getFile,
} from "../../core/storage.ts"
import { todayStats } from "../../core/workbench.ts"

todayStats.push({
  key: "uploadedFiles",
  order: 30,
  permission: "file:read",
  load: async (from, to) =>
    (
      await db
        .select({ n: count() })
        .from(files)
        .where(and(eq(files.status, "ready"), within(files.createdAt, { from, to })))
    )[0]!.n,
})

const media = ["image", "video", "audio"] as const

export const handlers = {
  list: os.admin.files.list.handler(async ({ input }) => {
    const where = and(
      eq(files.status, "ready"),
      input.q ? contains(files.name, input.q) : undefined,
      input.public === undefined ? undefined : eq(files.public, input.public),
      input.type === "other"
        ? not(or(...media.map((m) => like(files.mime, `${m}/%`)))!)
        : input.type && like(files.mime, `${input.type}/%`),
      within(files.createdAt, input),
    )
    const page = await paginate(
      input,
      (l, o) =>
        db
          .select({ file: files, uploader: staff.name })
          .from(files)
          .leftJoin(staff, eq(staff.id, files.staffId))
          .where(where)
          .orderBy(desc(files.createdAt), files.id)
          .limit(l)
          .offset(o),
      db.select(countRows).from(files).where(where),
    )
    return {
      ...page,
      items: page.items.map(({ file, uploader }) => ({ ...file, uploader, url: fileUrl(file) })),
    }
  }),
  limits: os.admin.files.limits.handler(() => ({ maxMb: env.MAX_UPLOAD_MB, direct: directUpload })),
  createUpload: os.admin.files.createUpload.handler(({ input, context }) => {
    context.audit({ target: input.name })
    return createUpload({ ...input, staffId: staffOf(context).id })
  }),
  completeUpload: os.admin.files.completeUpload.handler(async ({ input, context }) => {
    const file = await completeUpload(input.id, staffOf(context).id)
    context.audit({ target: file.name })
    return { ...file, url: fileUrl(file) }
  }),
  update: os.admin.files.update.handler(async ({ input: { id, ...values }, context }) => {
    const file = found(await getFile(id))
    context.audit({ target: file.name })
    if (file.public && values.public === false) await assertUnused(file)
    if (Object.values(values).some((v) => v !== undefined))
      await db.update(files).set(values).where(eq(files.id, id))
    return { ok: true as const }
  }),
  remove: os.admin.files.remove.handler(async ({ input, context }) => {
    context.audit({ target: (await deleteFile(input.id)).name })
    return { ok: true as const }
  }),
}
