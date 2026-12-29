import { and, asc, count, desc, eq, gte, ne, or } from "drizzle-orm"
import { contains, countRows, db, paginate, within } from "../../core/db/index.ts"
import { posts } from "./posts.table.ts"

/** Only the repo touches the database; no business rules here */
export type PostRow = typeof posts.$inferSelect
type ListInput = {
  page: number
  pageSize: number
  q?: string
  status?: PostRow["status"]
  sort?: "createdAt" | "publishedAt" | "title"
  desc?: boolean
  locale?: string
  category?: string
  from?: Date
  to?: Date
}
export type PostValues = Pick<
  PostRow,
  "slug" | "title" | "summary" | "content" | "coverUrl" | "category" | "locale"
>

export function list(input: ListInput) {
  const where = and(
    input.status ? eq(posts.status, input.status) : undefined,
    input.locale ? eq(posts.locale, input.locale) : undefined,
    input.category ? eq(posts.category, input.category) : undefined,
    within(posts.publishedAt, input),
    input.q ? or(contains(posts.title, input.q), contains(posts.slug, input.q)) : undefined,
  )
  const order = (input.desc === false ? asc : desc)(posts[input.sort ?? "createdAt"])
  return paginate(
    input,
    (l, o) => db.select().from(posts).where(where).orderBy(order, posts.id).limit(l).offset(o),
    db.select(countRows).from(posts).where(where),
  )
}
export const categories = ({ locale, status }: Pick<ListInput, "locale" | "status">) =>
  db
    .select({ name: posts.category, count: count() })
    .from(posts)
    .where(
      and(
        ne(posts.category, ""),
        locale ? eq(posts.locale, locale) : undefined,
        status ? eq(posts.status, status) : undefined,
      ),
    )
    .groupBy(posts.category)
    .orderBy(desc(count()), asc(posts.category))
export const byId = async (id: string) => (await db.select().from(posts).where(eq(posts.id, id)))[0]
export const bySlug = async (slug: string, locale: string) =>
  (
    await db
      .select()
      .from(posts)
      .where(and(eq(posts.slug, slug), eq(posts.locale, locale)))
  )[0]
export const insert = async (values: PostValues) => (await db.insert(posts).values(values).returning())[0]!
export const update = async (id: string, values: Partial<PostRow>) =>
  (await db.update(posts).set(values).where(eq(posts.id, id)).returning())[0]
export const remove = (id: string) => db.delete(posts).where(eq(posts.id, id))
export const countPublished = async () =>
  (await db.select({ n: count() }).from(posts).where(eq(posts.status, "published")))[0]!.n
const live = eq(posts.status, "published")
export const countPublishedBetween = async (from: Date, to: Date) =>
  (
    await db
      .select({ n: count() })
      .from(posts)
      .where(and(live, within(posts.publishedAt, { from, to })))
  )[0]!.n
export const publishedSince = async (since: Date, limit: number) =>
  (
    await db
      .select({ id: posts.id, title: posts.title, at: posts.publishedAt })
      .from(posts)
      .where(and(live, gte(posts.publishedAt, since)))
      .orderBy(desc(posts.publishedAt))
      .limit(limit)
  ).map((r) => ({ ...r, at: r.at! }))

/** Publishes only when due and still at the originally scheduled time; after a reschedule or cancel, old jobs do nothing */
export const publishScheduled = (id: string, at: Date) =>
  db
    .update(posts)
    .set({ status: "published" })
    .where(and(eq(posts.id, id), eq(posts.status, "scheduled"), eq(posts.publishedAt, at)))
/** Whether a post shows this file, as its cover or in the text */
export const usesFile = async (url: string) =>
  (
    await db
      .select({ id: posts.id })
      .from(posts)
      .where(or(eq(posts.coverUrl, url), contains(posts.content, url)))
      .limit(1)
  ).length > 0
