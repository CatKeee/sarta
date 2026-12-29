import { createHash } from "node:crypto"
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm"
import semver from "semver"
import type { ApiInputs } from "@app/contract"
import { contains, countRows, db, paginate } from "../../core/db/index.ts"
import { files } from "../../core/db/schema.ts"
import { appError, found } from "../../core/errors.ts"
import { deleteFile, getFile, readFile } from "../../core/storage.ts"
import { releaseArtifacts, releases } from "./releases.table.ts"

type Inputs = ApiInputs["admin"]["releases"]
type ReleaseRow = typeof releases.$inferSelect
export type Platform = (typeof releaseArtifacts.$inferSelect)["platform"]
export type Arch = (typeof releaseArtifacts.$inferSelect)["arch"]
export type Kind = (typeof releaseArtifacts.$inferSelect)["kind"]

async function withArtifacts(rows: ReleaseRow[]) {
  if (rows.length === 0) return []
  const list = await db
    .select({ artifact: releaseArtifacts, file: files })
    .from(releaseArtifacts)
    .innerJoin(files, eq(files.id, releaseArtifacts.fileId))
    .where(
      inArray(
        releaseArtifacts.releaseId,
        rows.map((r) => r.id),
      ),
    )
  return rows.map((release) => ({
    ...release,
    artifacts: list
      .filter((x) => x.artifact.releaseId === release.id)
      .map(({ artifact, file }) => ({
        ...artifact,
        name: file.name,
        size: file.size,
        sha256: file.sha256,
        url: `/api/releases/download/${artifact.id}`,
      })),
  }))
}
export type ReleaseWithArtifacts = Awaited<ReturnType<typeof withArtifacts>>[number]

export async function listReleases(input: {
  page: number
  pageSize: number
  q?: string
  channel?: ReleaseRow["channel"]
  status?: ReleaseRow["status"]
}) {
  const where = and(
    input.status ? eq(releases.status, input.status) : undefined,
    input.channel ? eq(releases.channel, input.channel) : undefined,
    input.q ? contains(releases.version, input.q) : undefined,
  )
  const page = await paginate(
    input,
    (l, o) => db.select().from(releases).where(where).orderBy(desc(releases.createdAt)).limit(l).offset(o),
    db.select(countRows).from(releases).where(where),
  )
  return { ...page, items: await withArtifacts(page.items) }
}

export const publishedSince = async (since: Date, limit: number) =>
  (
    await db
      .select({ id: releases.id, title: releases.version, at: releases.publishedAt })
      .from(releases)
      .where(and(eq(releases.status, "published"), gte(releases.publishedAt, since)))
      .orderBy(desc(releases.publishedAt))
      .limit(limit)
  ).map((r) => ({ ...r, at: r.at! }))

const getRelease = async (id: string) =>
  found((await db.select().from(releases).where(eq(releases.id, id)))[0])
async function getDraft(id: string) {
  const release = await getRelease(id)
  if (release.status !== "draft") throw appError("RELEASE_NOT_DRAFT", 409)
  return release
}

export async function createRelease(input: Inputs["create"]) {
  const [existing] = await db
    .select({ id: releases.id })
    .from(releases)
    .where(and(eq(releases.version, input.version), eq(releases.channel, input.channel)))
  if (existing) throw appError("RELEASE_EXISTS", 409)
  return (await db.insert(releases).values(input).returning())[0]!
}
/** Finds the draft for this version or creates one. Published versions can't take more installers */
export async function draftFor(input: Pick<Inputs["create"], "version" | "channel">) {
  const [existing] = await db
    .select()
    .from(releases)
    .where(and(eq(releases.version, input.version), eq(releases.channel, input.channel)))
  if (existing && existing.status !== "draft") throw appError("RELEASE_NOT_DRAFT", 409)
  return existing ?? createRelease(input)
}
export async function updateRelease({ id, ...values }: Inputs["update"]) {
  return found((await db.update(releases).set(values).where(eq(releases.id, id)).returning())[0])
}

export async function addArtifact(input: Inputs["addArtifact"]) {
  const release = await getDraft(input.id)
  const file = found(await getFile(input.fileId))
  const { signature = "", build = "" } = input
  // An unsigned update would fail on every client, so stop it when it is registered
  if ((input.kind === "tauri" && !signature) || (input.kind === "sparkle" && (!signature || !build)))
    throw appError("RELEASE_SIGNATURE_REQUIRED", 422)
  let sha1 = ""
  if (input.kind === "squirrel") {
    const hash = createHash("sha1")
    for await (const chunk of await readFile(file)) hash.update(chunk as Buffer)
    sha1 = hash.digest("hex").toUpperCase()
  }
  await db.insert(releaseArtifacts).values({
    releaseId: input.id,
    fileId: input.fileId,
    platform: input.platform,
    arch: input.arch,
    kind: input.kind,
    signature: signature.trim(),
    build,
    sha1,
  })
  return release
}
export async function removeArtifact(releaseId: string, artifactId: string) {
  await getDraft(releaseId)
  const [row] = await db
    .delete(releaseArtifacts)
    .where(and(eq(releaseArtifacts.id, artifactId), eq(releaseArtifacts.releaseId, releaseId)))
    .returning()
  await deleteFile(found(row).fileId)
}
export async function publishRelease(id: string) {
  const release = await getRelease(id)
  const [artifacts] = await db
    .select({ n: count() })
    .from(releaseArtifacts)
    .where(eq(releaseArtifacts.releaseId, id))
  if (artifacts!.n === 0) throw appError("RELEASE_EMPTY", 422)
  await db
    .update(releases)
    .set({ status: "published", publishedAt: release.publishedAt ?? new Date() })
    .where(eq(releases.id, id))
  return release
}
/** After a withdrawal clients get the previous published version; those already updated are unaffected */
export async function withdrawRelease(id: string) {
  return found(
    (await db.update(releases).set({ status: "withdrawn" }).where(eq(releases.id, id)).returning())[0],
  )
}
export async function removeRelease(id: string) {
  const release = await getDraft(id)
  const rows = await db
    .select({ fileId: releaseArtifacts.fileId })
    .from(releaseArtifacts)
    .where(eq(releaseArtifacts.releaseId, id))
  await db.delete(releases).where(eq(releases.id, id))
  for (const { fileId } of rows) await deleteFile(fileId)
  return release
}

/** The beta channel also includes stable, so testers move on once the final version is out */
async function published(channel: ReleaseRow["channel"]) {
  const rows = await db
    .select()
    .from(releases)
    .where(
      and(
        eq(releases.status, "published"),
        channel === "stable" ? eq(releases.channel, "stable") : undefined,
      ),
    )
  return rows.sort((a, b) => semver.rcompare(a.version, b.version))
}

/** The same client always gets the same answer for a version, so an update doesn't come and go */
export function inRollout(release: { id: string; rollout: number }, clientId: string | undefined): boolean {
  if (release.rollout >= 100) return true
  if (!clientId) return false
  return (
    createHash("sha256").update(`${release.id}:${clientId}`).digest().readUInt32BE(0) % 100 < release.rollout
  )
}

export async function latestRelease(
  channel: ReleaseRow["channel"],
  target?: { platform: Platform; arch: Arch; kind: Kind; clientId?: string },
) {
  for (const release of await withArtifacts(await published(channel))) {
    if (!target) {
      if (release.artifacts.some((a) => a.kind === "installer")) return { release, artifact: undefined }
      continue
    }
    const match = release.artifacts.filter((a) => a.platform === target.platform && a.kind === target.kind)
    const artifact = match.find((a) => a.arch === target.arch) ?? match.find((a) => a.arch === "universal")
    if (artifact && inRollout(release, target.clientId)) return { release, artifact }
  }
  return undefined
}

export async function checkVersion(version: string, channel: ReleaseRow["channel"]) {
  const list = await published(channel)
  const minimums = list.map((r) => r.minVersion).filter(Boolean)
  return { latest: list[0]?.version ?? null, mustUpdate: minimums.some((min) => semver.lt(version, min)) }
}

export async function findDownload(artifactId: string) {
  const [row] = await db
    .select({ artifact: releaseArtifacts, status: releases.status, file: files })
    .from(releaseArtifacts)
    .innerJoin(releases, eq(releases.id, releaseArtifacts.releaseId))
    .innerJoin(files, eq(files.id, releaseArtifacts.fileId))
    .where(eq(releaseArtifacts.id, artifactId))
  if (!row || row.status !== "published") throw appError("NOT_FOUND")
  return row.file
}
export const countDownload = (artifactId: string) =>
  db
    .update(releaseArtifacts)
    .set({ downloads: sql`${releaseArtifacts.downloads} + 1` })
    .where(eq(releaseArtifacts.id, artifactId))
