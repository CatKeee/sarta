import { createHash } from "node:crypto"
import { createReadStream, createWriteStream } from "node:fs"
import { mkdir, rm } from "node:fs/promises"
import path from "node:path"
import { Readable, Transform } from "node:stream"
import { pipeline } from "node:stream/promises"
import { uploadPurposes, type UploadPurpose } from "@app/contract/modules/files"
import { and, eq, lt } from "drizzle-orm"
import { db } from "./db/index.ts"
import { files } from "./db/schema.ts"
import { env } from "./env.ts"
import { appError } from "./errors.ts"
import { detectType } from "./file-type.ts"

interface Driver {
  put(key: string, body: Readable, size: number, mime: string): Promise<void>
  /** start and end are both inclusive */
  get(key: string, range?: { start: number; end: number }): Promise<Readable>
  remove(key: string): Promise<void>
  /** For uploads that go straight to the bucket: a signed address, and a check of what arrived */
  signPut?(key: string, size: number, mime: string): Promise<string>
  size?(key: string): Promise<number | undefined>
}

const root = path.join(env.DATA_DIR, "files")
const local: Driver = {
  async put(key, body) {
    const target = path.join(root, key)
    await mkdir(path.dirname(target), { recursive: true })
    try {
      await pipeline(body, createWriteStream(target, { flags: "wx" }))
    } catch (error) {
      await rm(target, { force: true })
      throw error
    }
  },
  get: async (key, range) => createReadStream(path.join(root, key), range),
  remove: (key) => rm(path.join(root, key), { force: true }),
}

let s3Driver: Promise<Driver> | undefined
/** Works with anything that speaks S3: R2, OSS, COS, MinIO */
const s3 = () =>
  (s3Driver ??= (async () => {
    const { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } =
      await import("@aws-sdk/client-s3")
    const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner")
    const client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT || undefined,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    })
    const Bucket = env.S3_BUCKET
    return {
      put: async (Key, Body, ContentLength, ContentType) =>
        void (await client.send(new PutObjectCommand({ Bucket, Key, Body, ContentLength, ContentType }))),
      get: async (Key, range) =>
        (
          await client.send(
            new GetObjectCommand({ Bucket, Key, Range: range && `bytes=${range.start}-${range.end}` }),
          )
        ).Body as Readable,
      remove: async (Key) => void (await client.send(new DeleteObjectCommand({ Bucket, Key }))),
      // Type and length are part of the signature, so nothing else can be sent
      signPut: (Key, ContentLength, ContentType) =>
        getSignedUrl(client, new PutObjectCommand({ Bucket, Key, ContentLength, ContentType }), {
          expiresIn: 900,
          signableHeaders: new Set(["content-type", "content-length"]),
        }),
      size: (Key) =>
        client.send(new HeadObjectCommand({ Bucket, Key })).then(
          (r) => r.ContentLength,
          () => undefined,
        ),
    }
  })())

export const storageDriver = env.S3_BUCKET ? "s3" : "local"
export const directUpload = storageDriver === "s3" && env.S3_DIRECT_UPLOAD
const driverOf = (name: string) => (name === "s3" ? s3() : Promise.resolve(local))

export interface SaveOptions {
  name: string
  mime: string
  size: number
  public?: boolean
  /** Decides the allowed types and size. Leave it out for files the server makes itself */
  purpose?: UploadPurpose
  staffId?: string
  userId?: string
}
export type StoredFile = typeof files.$inferSelect

/** Size limit of a purpose in MB, never above MAX_UPLOAD_MB */
export const maxMb = (purpose: UploadPurpose) =>
  Math.min(uploadPurposes[purpose].maxMb ?? Infinity, env.MAX_UPLOAD_MB)

/** The declared type can be anything, so purposes that limit types go by the first bytes. Returns the real type */
function checkType(purpose: UploadPurpose, declared: string, head: Buffer) {
  const { accept } = uploadPurposes[purpose]
  if (!accept) return declared
  const actual = detectType(head)
  if (!actual || !accept.includes(actual)) throw appError("FILE_TYPE_NOT_ALLOWED", 415)
  return actual
}

/** Reads the first bytes and returns them with a stream that still has everything */
async function peek(body: Readable) {
  const source = body[Symbol.asyncIterator]() as AsyncIterator<Buffer>
  const chunks: Buffer[] = []
  let length = 0
  while (length < 1024) {
    const { done, value } = await source.next()
    if (done) break
    chunks.push(value)
    length += value.length
  }
  const all = async function* () {
    yield* chunks
    yield* { [Symbol.asyncIterator]: () => source }
  }
  return { head: Buffer.concat(chunks), body: Readable.from(all(), { objectMode: false }) }
}

const newKey = (name: string) => {
  const ext = path
    .extname(name)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, "")
    .slice(0, 12)
  return `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}${ext}`
}
const columns = ({ name, mime, size, purpose = "file", staffId, userId, ...o }: SaveOptions) => ({
  driver: storageDriver,
  name: name.slice(0, 200),
  mime,
  size,
  purpose,
  staffId,
  userId,
  public: uploadPurposes[purpose].public ?? o.public ?? false,
})

export const fileUrl = (file: { id: string }) => `/api/files/${file.id}`

/** Streams to storage and records it in the files table. size must match the actual content */
export async function saveFile(body: Readable | Uint8Array, options: SaveOptions): Promise<StoredFile> {
  const purpose = options.purpose ?? "file"
  if (options.size > maxMb(purpose) * 1024 * 1024) throw appError("FILE_TOO_LARGE", 413)
  let input = body instanceof Uint8Array ? Readable.from([Buffer.from(body)]) : body
  let { mime } = options
  if (uploadPurposes[purpose].accept) {
    const peeked = await peek(input)
    mime = checkType(purpose, mime, peeked.head)
    input = peeked.body
  }
  const hash = createHash("sha256")
  let received = 0
  const meter = new Transform({
    transform(chunk: Buffer, _, done) {
      received += chunk.length
      if (received > options.size) return done(new Error("SIZE_MISMATCH"))
      hash.update(chunk)
      done(null, chunk)
    },
    flush(done) {
      done(received === options.size ? null : new Error("SIZE_MISMATCH"))
    },
  })
  const key = newKey(options.name)
  const driver = await driverOf(storageDriver)
  // If the input stream breaks, make meter fail too; otherwise the write waits forever
  input.on("error", (error) => meter.destroy(error))
  try {
    await driver.put(key, input.pipe(meter), options.size, mime)
  } catch (error) {
    if (error instanceof Error && error.message === "SIZE_MISMATCH") throw appError("BAD_REQUEST")
    throw error
  }
  const [row] = await db
    .insert(files)
    .values({ ...columns({ ...options, mime }), key, sha256: hash.digest("hex") })
    .returning()
  return row!
}

/** Step one of a direct upload: reserve the file and return the address the browser sends it to */
export async function createUpload(options: SaveOptions) {
  const driver = await driverOf(storageDriver)
  if (!directUpload || !driver.signPut) throw appError("NOT_FOUND")
  const purpose = options.purpose ?? "file"
  if (options.size > maxMb(purpose) * 1024 * 1024) throw appError("FILE_TOO_LARGE", 413)
  const accept: readonly string[] | undefined = uploadPurposes[purpose].accept
  if (accept && !accept.includes(options.mime)) throw appError("FILE_TYPE_NOT_ALLOWED", 415)
  const key = newKey(options.name)
  const url = await driver.signPut(key, options.size, options.mime)
  const [row] = await db
    .insert(files)
    .values({ ...columns(options), key, sha256: "", status: "pending" })
    .returning({ id: files.id })
  return { id: row!.id, url }
}

/** Step two: only once the content is there and is what it claimed to be can the file be used */
export async function completeUpload(id: string, staffId: string): Promise<StoredFile> {
  const [file] = await db
    .select()
    .from(files)
    .where(and(eq(files.id, id), eq(files.status, "pending"), eq(files.staffId, staffId)))
    .limit(1)
  if (!file) throw appError("NOT_FOUND")
  const driver = await driverOf(file.driver)
  try {
    if ((await driver.size?.(file.key)) !== file.size) throw appError("BAD_REQUEST")
    const { head, body } = await peek(
      await driver.get(file.key, { start: 0, end: Math.min(1024, file.size) - 1 }),
    )
    body.destroy()
    const mime = checkType(file.purpose as UploadPurpose, file.mime, head)
    const [row] = await db.update(files).set({ status: "ready", mime }).where(eq(files.id, id)).returning()
    return row!
  } catch (error) {
    await driver.remove(file.key).catch(() => {})
    await db.delete(files).where(eq(files.id, id))
    throw error
  }
}

/** Direct uploads that were started but never finished */
export async function removeAbandonedUploads(before: Date) {
  const rows = await db
    .select()
    .from(files)
    .where(and(eq(files.status, "pending"), lt(files.createdAt, before)))
  for (const file of rows) {
    await (await driverOf(file.driver)).remove(file.key)
    await db.delete(files).where(eq(files.id, file.id))
  }
}

export async function getFile(id: string) {
  const [row] = await db
    .select()
    .from(files)
    .where(and(eq(files.id, id), eq(files.status, "ready")))
    .limit(1)
  return row
}
export const readFile = async (file: StoredFile, range?: { start: number; end: number }) =>
  (await driverOf(file.driver)).get(file.key, range)

/**
 * Data that holds a file's address rather than a foreign key. Modules push a check from their own admin file;
 * while any of them returns true, the file can't be deleted or made private.
 */
export const fileReferences: ((url: string) => Promise<boolean>)[] = []
export async function assertUnused(file: StoredFile) {
  const used = await Promise.all(fileReferences.map((check) => check(fileUrl(file))))
  if (used.includes(true)) throw appError("FILE_IN_USE", 409)
}

export async function deleteFile(id: string) {
  const file = await getFile(id)
  if (!file) throw appError("NOT_FOUND")
  await assertUnused(file)
  // Delete the row first: if another table references it, the foreign key stops us and the file itself is untouched
  await db
    .delete(files)
    .where(eq(files.id, id))
    .catch(() => {
      throw appError("FILE_IN_USE", 409)
    })
  await (await driverOf(file.driver)).remove(file.key)
  return file
}
