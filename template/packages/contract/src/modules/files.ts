import { z } from "zod"
import { AUTHENTICATED, adminApi, idInput, listOutput, listQuery, ok, period } from "../base.ts"

export const permissions = ["file:read", "file:create", "file:update", "file:delete"] as const

export interface PurposeDef {
  /** Allowed types, checked against the content itself. Left out: anything */
  accept?: readonly string[]
  /** Size limit in MB, on top of MAX_UPLOAD_MB */
  maxMb?: number
  /** Always public or always private. Left out: the uploader decides */
  public?: boolean
  // #if users
  /** Website users may upload it too, through POST /api/app/files */
  app?: boolean
  // #endif
}
const purposes = <const T extends Record<string, PurposeDef>>(defs: T): Record<keyof T, PurposeDef> => defs
const photos = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"] as const

/** What an upload is for, and what is allowed. Add one here instead of checking types in each page */
export const uploadPurposes = purposes({
  file: {},
  image: { accept: photos, maxMb: 10, public: true },
  /** Logo, favicon and other site images */
  brand: { accept: [...photos, "image/svg+xml", "image/x-icon"], maxMb: 2, public: true },
  // #if users
  avatar: { accept: photos, maxMb: 2, public: true, app: true },
  attachment: { accept: [...photos, "application/pdf"], maxMb: 20, public: false, app: true },
  // #endif
})
export type UploadPurpose = keyof typeof uploadPurposes
export const UploadPurpose = z.enum(Object.keys(uploadPurposes) as [UploadPurpose, ...UploadPurpose[]])

export const FileItem = z.object({
  id: z.string(),
  name: z.string(),
  mime: z.string(),
  size: z.int(),
  public: z.boolean(),
  purpose: z.string(),
  url: z.string(),
  /** Staff member who uploaded it */
  uploader: z.string().nullable(),
  createdAt: z.date(),
})
export type FileItem = z.output<typeof FileItem>
export const FileType = z.enum(["image", "video", "audio", "other"])
/** What an upload returns */
export const UploadedFile = FileItem.omit({ uploader: true })
export type UploadedFile = z.output<typeof UploadedFile>

export const admin = {
  list: adminApi("file:read")
    .route({ method: "GET", path: "/admin/files" })
    .input(listQuery.extend({ ...period, type: FileType.optional(), public: z.boolean().optional() }))
    .output(listOutput(FileItem)),
  /** What the upload controls need to know. direct: send files to the bucket with createUpload */
  limits: adminApi(AUTHENTICATED)
    .route({ method: "GET", path: "/admin/files/limits" })
    .output(z.object({ maxMb: z.number(), direct: z.boolean() })),
  /**
   * Direct upload, only with S3_DIRECT_UPLOAD: createUpload, PUT the file to url with the same content-type, completeUpload.
   * Otherwise the file goes through the API: POST /api/admin/files, a plain HTTP route because it streams
   */
  createUpload: adminApi("file:create")
    .route({ method: "POST", path: "/admin/files/uploads" })
    .input(
      z.object({
        name: z.string().min(1).max(200),
        mime: z.string().min(1).max(200),
        size: z.int().min(1),
        public: z.boolean().default(false),
        purpose: UploadPurpose.default("file"),
      }),
    )
    .output(z.object({ id: z.string(), url: z.string() })),
  completeUpload: adminApi("file:create")
    .route({ method: "POST", path: "/admin/files/uploads/{id}/complete" })
    .input(idInput)
    .output(UploadedFile),
  update: adminApi("file:update")
    .route({ method: "PATCH", path: "/admin/files/{id}" })
    .input(
      idInput.extend({ name: z.string().trim().min(1).max(200).optional(), public: z.boolean().optional() }),
    )
    .output(ok),
  remove: adminApi("file:delete")
    .route({ method: "DELETE", path: "/admin/files/{id}" })
    .input(idInput)
    .output(ok),
}
