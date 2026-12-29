import { and, desc, eq, getTableColumns, or } from "drizzle-orm"
import { contains, countRows, db, paginate, within } from "../../core/db/index.ts"
import { announcementReads, announcements } from "./announcements.table.ts"

type Row = typeof announcements.$inferSelect
export type AnnouncementValues = Pick<Row, "title" | "content" | "pinned">
const newest = [desc(announcements.pinned), desc(announcements.createdAt), announcements.id]

export function list(input: {
  page: number
  pageSize: number
  q?: string
  pinned?: boolean
  from?: Date
  to?: Date
}) {
  const where = and(
    input.q
      ? or(contains(announcements.title, input.q), contains(announcements.content, input.q))
      : undefined,
    input.pinned === undefined ? undefined : eq(announcements.pinned, input.pinned),
    within(announcements.createdAt, input),
  )
  return paginate(
    input,
    (l, o) =>
      db
        .select()
        .from(announcements)
        .where(where)
        .orderBy(...newest)
        .limit(l)
        .offset(o),
    db.select(countRows).from(announcements).where(where),
  )
}
export const latest = async (staffId: string, limit: number) =>
  (
    await db
      .select({ ...getTableColumns(announcements), readAt: announcementReads.createdAt })
      .from(announcements)
      .leftJoin(
        announcementReads,
        and(eq(announcementReads.announcementId, announcements.id), eq(announcementReads.staffId, staffId)),
      )
      .orderBy(...newest)
      .limit(limit)
  ).map(({ readAt, ...row }) => ({ ...row, read: !!readAt }))
export const byId = async (id: string) =>
  (await db.select().from(announcements).where(eq(announcements.id, id)))[0]
export const insert = async (values: AnnouncementValues & { author: string }) =>
  (await db.insert(announcements).values(values).returning())[0]!
export const update = async (id: string, values: AnnouncementValues) =>
  (await db.update(announcements).set(values).where(eq(announcements.id, id)).returning())[0]
export const remove = async (id: string) =>
  (await db.delete(announcements).where(eq(announcements.id, id)).returning())[0]
export const markRead = (announcementId: string, staffId: string) =>
  db.insert(announcementReads).values({ announcementId, staffId }).onConflictDoNothing()
