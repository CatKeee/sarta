import { and, asc, count, desc, eq } from "drizzle-orm"
import { db } from "../../core/db/index.ts"
import { auditLogs, roles, staffRoles } from "../../core/db/schema.ts"
import { staffTodos } from "./workbench.table.ts"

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

export const roleNames = async (staffId: string) =>
  (
    await db
      .select({ name: roles.name })
      .from(staffRoles)
      .innerJoin(roles, eq(roles.id, staffRoles.roleId))
      .where(eq(staffRoles.staffId, staffId))
      .orderBy(roles.createdAt)
  ).map((r) => r.name)
export const recentActions = (staffId: string) =>
  db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      target: auditLogs.target,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .where(eq(auditLogs.staffId, staffId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(8)
