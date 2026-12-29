import { bool, id, index, json, str, table, time } from "../../core/db/columns.ts"
import { staff } from "../../core/db/schema.ts"

export const staffTodos = table(
  "staff_todos",
  {
    id: id(),
    staffId: str()
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    title: str().notNull(),
    done: bool().notNull().default(false),
    createdAt: time()
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [index("staff_todos_staff_idx").on(t.staffId, t.createdAt)],
)
export const staffEvents = table(
  "staff_events",
  {
    id: id(),
    staffId: str()
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    title: str().notNull(),
    startsAt: time().notNull(),
    createdAt: time()
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [index("staff_events_staff_idx").on(t.staffId, t.startsAt)],
)
/** One row per person, created the first time they change something */
export const staffPreferences = table("staff_preferences", {
  staffId: str()
    .primaryKey()
    .references(() => staff.id, { onDelete: "cascade" }),
  shortcuts: json<string[]>().notNull(),
  updatedAt: time()
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
})
