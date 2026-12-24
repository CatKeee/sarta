import { id, index, int, str, table, time, uniqueIndex } from "../../core/db/columns.ts"
import { files } from "../../core/db/schema.ts"

export const releases = table(
  "releases",
  {
    id: id(),
    version: str().notNull(),
    channel: str().$type<"stable" | "beta">().notNull(),
    notes: str().notNull().default(""),
    status: str().$type<"draft" | "published" | "withdrawn">().notNull().default("draft"),
    minVersion: str().notNull().default(""),
    rollout: int().notNull().default(100),
    publishedAt: time(),
    createdAt: time()
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("releases_version_channel_unique").on(t.version, t.channel)],
)
export const releaseArtifacts = table(
  "release_artifacts",
  {
    id: id(),
    releaseId: str()
      .notNull()
      .references(() => releases.id, { onDelete: "cascade" }),
    /** No cascade: a file used by a release can't be deleted from the file manager */
    fileId: str()
      .notNull()
      .references(() => files.id),
    platform: str().$type<"macos" | "windows" | "linux">().notNull(),
    arch: str().$type<"x64" | "arm64" | "universal">().notNull(),
    kind: str().$type<"installer" | "tauri" | "sparkle" | "squirrel">().notNull(),
    signature: str().notNull().default(""),
    build: str().notNull().default(""),
    /** The RELEASES manifest of Squirrel.Windows requires SHA-1 */
    sha1: str().notNull().default(""),
    downloads: int().notNull().default(0),
  },
  (t) => [index("release_artifacts_release_idx").on(t.releaseId)],
)
