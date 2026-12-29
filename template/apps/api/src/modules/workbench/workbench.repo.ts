import { and, asc, count, desc, eq } from "drizzle-orm"
import { db, within } from "../../core/db/index.ts"
import { staffEvents, staffPreferences, staffTodos } from "./workbench.table.ts"

/** Every query is limited to one person: staffId always comes from the session, never from the input */
const own = (staffId: string, id: string) => and(eq(staffTodos.id, id), eq(staffTodos.staffId, staffId))

export const todos = (staffId: string) =>
  db
    .select()
    .from(staffTodos)
    .where(eq(staffTodos.staffId, staffId))
    .orderBy(asc(staffTodos.done), desc(staffTodos.createdAt), staffTodos.id)
export const countTodos = async (staffId: string) =>
  (await db.select({ n: count() }).from(staffTodos).where(eq(staffTodos.staffId, staffId)))[0]!.n
export const insertTodo = async (staffId: string, title: string) =>
  (await db.insert(staffTodos).values({ staffId, title }).returning())[0]!
export const updateTodo = async (
  staffId: string,
  id: string,
  values: Partial<Pick<typeof staffTodos.$inferSelect, "title" | "done">>,
) => (await db.update(staffTodos).set(values).where(own(staffId, id)).returning())[0]
export const removeTodo = async (staffId: string, id: string) =>
  (await db.delete(staffTodos).where(own(staffId, id)).returning())[0]
export const clearDone = (staffId: string) =>
  db.delete(staffTodos).where(and(eq(staffTodos.staffId, staffId), eq(staffTodos.done, true)))

type EventValues = Pick<typeof staffEvents.$inferSelect, "title" | "startsAt">
const ownEvent = (staffId: string, id: string) =>
  and(eq(staffEvents.id, id), eq(staffEvents.staffId, staffId))

export const events = (staffId: string, period: { from: Date; to: Date }) =>
  db
    .select()
    .from(staffEvents)
    .where(and(eq(staffEvents.staffId, staffId), within(staffEvents.startsAt, period)))
    .orderBy(asc(staffEvents.startsAt), staffEvents.id)
export const countEvents = async (staffId: string) =>
  (await db.select({ n: count() }).from(staffEvents).where(eq(staffEvents.staffId, staffId)))[0]!.n
export const insertEvent = async (staffId: string, values: EventValues) =>
  (
    await db
      .insert(staffEvents)
      .values({ staffId, ...values })
      .returning()
  )[0]!
export const updateEvent = async (staffId: string, id: string, values: EventValues) =>
  (await db.update(staffEvents).set(values).where(ownEvent(staffId, id)).returning())[0]
export const removeEvent = async (staffId: string, id: string) =>
  (await db.delete(staffEvents).where(ownEvent(staffId, id)).returning())[0]

export const shortcuts = async (staffId: string) =>
  (await db.select().from(staffPreferences).where(eq(staffPreferences.staffId, staffId)))[0]?.shortcuts ??
  null
export const saveShortcuts = (staffId: string, paths: string[]) =>
  db
    .insert(staffPreferences)
    .values({ staffId, shortcuts: paths })
    .onConflictDoUpdate({
      target: staffPreferences.staffId,
      set: { shortcuts: paths, updatedAt: new Date() },
    })
