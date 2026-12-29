import { z } from "zod"
import { adminApi, idInput, listOutput, listQuery, ok, publicApi } from "../base.ts"

export const permissions = ["release:read", "release:write", "release:publish"] as const

export const Channel = z.enum(["stable", "beta"])
export const Platform = z.enum(["macos", "windows", "linux"])
export const Arch = z.enum(["x64", "arm64", "universal"])
/**
 * installer is for the download page; the other three are update packages:
 * tauri needs a .sig signature; sparkle needs an EdDSA signature and build number; squirrel is -full.nupkg
 */
export const ArtifactKind = z.enum(["installer", "tauri", "sparkle", "squirrel"])

export const ReleaseStatus = z.enum(["draft", "published", "withdrawn"])

export const Artifact = z.object({
  id: z.string(),
  platform: Platform,
  arch: Arch,
  kind: ArtifactKind,
  name: z.string(),
  size: z.int(),
  sha256: z.string(),
  signature: z.string(),
  build: z.string(),
  url: z.string(),
  downloads: z.int(),
})
export const Release = z.object({
  id: z.string(),
  version: z.string(),
  channel: Channel,
  notes: z.string(),
  status: ReleaseStatus,
  /** Clients below this version must update. An empty string means no minimum */
  minVersion: z.string(),
  /** Rollout percentage, 1 to 100 */
  rollout: z.int(),
  publishedAt: z.date().nullable(),
  createdAt: z.date(),
  artifacts: z.array(Artifact),
})
const version = z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/)
const editable = z.object({
  notes: z.string().max(20_000).default(""),
  minVersion: z.union([version, z.literal("")]).default(""),
  rollout: z.int().min(1).max(100).default(100),
})

export const admin = {
  list: adminApi("release:read")
    .route({ method: "GET", path: "/admin/releases" })
    .input(listQuery.extend({ channel: Channel.optional(), status: ReleaseStatus.optional() }))
    .output(listOutput(Release)),
  create: adminApi("release:write")
    .route({ method: "POST", path: "/admin/releases" })
    .errors({ RELEASE_EXISTS: { status: 409 } })
    .input(editable.extend({ version, channel: Channel }))
    .output(idInput),
  update: adminApi("release:write")
    .route({ method: "PATCH", path: "/admin/releases/{id}" })
    .input(editable.partial().extend({ id: z.string() }))
    .output(ok),
  /** Upload the installer through the file endpoint first, then register the returned file ID here */
  addArtifact: adminApi("release:write")
    .route({ method: "POST", path: "/admin/releases/{id}/artifacts" })
    .errors({ RELEASE_SIGNATURE_REQUIRED: { status: 422 }, RELEASE_NOT_DRAFT: { status: 409 } })
    .input(
      idInput.extend({
        fileId: z.string(),
        platform: Platform,
        arch: Arch,
        kind: ArtifactKind,
        signature: z.string().max(2000).default(""),
        build: z.string().max(60).default(""),
      }),
    )
    .output(ok),
  removeArtifact: adminApi("release:write")
    .route({ method: "DELETE", path: "/admin/releases/{id}/artifacts/{artifactId}" })
    .errors({ RELEASE_NOT_DRAFT: { status: 409 } })
    .input(idInput.extend({ artifactId: z.string() }))
    .output(ok),
  publish: adminApi("release:publish")
    .route({ method: "POST", path: "/admin/releases/{id}/publish" })
    .errors({ RELEASE_EMPTY: { status: 422 } })
    .input(idInput)
    .output(ok),
  withdraw: adminApi("release:publish")
    .route({ method: "POST", path: "/admin/releases/{id}/withdraw" })
    .input(idInput)
    .output(ok),
  remove: adminApi("release:write")
    .route({ method: "DELETE", path: "/admin/releases/{id}" })
    .errors({ RELEASE_NOT_DRAFT: { status: 409 } })
    .input(idInput)
    .output(ok),
}

export const publicRoutes = {
  /** Download page: installers of the latest published version */
  latest: publicApi
    .route({ method: "GET", path: "/public/releases/latest" })
    .input(z.object({ channel: Channel.default("stable") }))
    .output(
      z
        .object({
          version: z.string(),
          notes: z.string(),
          publishedAt: z.date(),
          artifacts: z.array(Artifact),
        })
        .nullable(),
    ),
  /** Checked when the app starts: is an update mandatory? */
  check: publicApi
    .route({ method: "GET", path: "/public/releases/check" })
    .input(z.object({ version, channel: Channel.default("stable") }))
    .output(z.object({ latest: z.string().nullable(), mustUpdate: z.boolean() })),
}
