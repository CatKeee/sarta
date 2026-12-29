import { bool, id, index, str, table, time, uniqueIndex } from "../../core/db/columns.ts"
import { staff } from "../../core/db/schema.ts"

export const announcements = table(
  "announcements",
  {
    id: id(),
    title: str().notNull(),
    content: str().notNull().default(""),
    pinned: bool().notNull().default(false),
    /** The name at the time: an announcement outlives the person who wrote it */
    author: str().notNull(),
    createdAt: time()
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: time()
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (t) => [index("announcements_created_idx").on(t.pinned, t.createdAt)],
)
export const announcementReads = table(
  "announcement_reads",
  {
    id: id(),
    announcementId: str()
      .notNull()
      .references(() => announcements.id, { onDelete: "cascade" }),
    staffId: str()
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    createdAt: time()
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("announcement_reads_unique").on(t.announcementId, t.staffId)],
)
