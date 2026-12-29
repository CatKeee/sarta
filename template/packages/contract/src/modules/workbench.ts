import { z } from "zod"
import { idInput, ok, personalApi } from "../base.ts"

/**
 * The console's home page. Everyone who can sign in sees it, whatever their role, so it only ever returns
 * the caller's own data. Figures about the site or other people belong on the dashboard, behind a permission.
 */
export const Todo = z.object({
  id: z.string(),
  title: z.string(),
  done: z.boolean(),
  createdAt: z.date(),
})
export const TodoInput = z.object({ title: z.string().trim().min(1).max(200) })

export const admin = {
  overview: personalApi.route({ method: "GET", path: "/admin/workbench" }).output(
    z.object({
      roles: z.array(z.string()),
      /** The caller's own latest actions */
      recent: z.array(
        z.object({ id: z.string(), action: z.string(), target: z.string().nullable(), createdAt: z.date() }),
      ),
    }),
  ),
  todos: personalApi.route({ method: "GET", path: "/admin/workbench/todos" }).output(z.array(Todo)),
  addTodo: personalApi
    .route({ method: "POST", path: "/admin/workbench/todos" })
    .input(TodoInput)
    .output(Todo),
  updateTodo: personalApi
    .route({ method: "PUT", path: "/admin/workbench/todos/{id}" })
    .input(TodoInput.partial().extend({ id: z.string(), done: z.boolean().optional() }))
    .output(Todo),
  removeTodo: personalApi
    .route({ method: "DELETE", path: "/admin/workbench/todos/{id}" })
    .input(idInput)
    .output(ok),
  clearDone: personalApi.route({ method: "DELETE", path: "/admin/workbench/todos" }).output(ok),
}
