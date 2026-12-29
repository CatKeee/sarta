import { bool, id, index, str, table, time } from "../../core/db/columns.ts"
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
