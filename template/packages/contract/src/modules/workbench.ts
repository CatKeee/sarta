import { z } from "zod"
import { idInput, ok, personalApi } from "../base.ts"

/**
 * The console's home page. Everyone who can sign in sees it, whatever their role: their own to-dos, schedule and shortcuts,
 * plus today's figures and news of the modules they may read. Totals and staff numbers belong on the dashboard.
 */
export const Todo = z.object({
  id: z.string(),
  title: z.string(),
  done: z.boolean(),
  createdAt: z.date(),
})
export const TodoInput = z.object({ title: z.string().trim().min(1).max(200) })

export const Event = z.object({ id: z.string(), title: z.string(), startsAt: z.date() })
export const EventInput = z.object({ title: z.string().trim().min(1).max(200), startsAt: z.date() })

/** What the news card can report. Its text is workbench.news.kinds.<kind> */
export const NewsKind = z.enum([
  "jobFailed",
  // #if users
  "userJoined",
  // #endif
  // #if posts
  "postPublished",
  // #endif
  // #if releases
  "releasePublished",
  // #endif
])
export type NewsKind = z.output<typeof NewsKind>

export const admin = {
  /** Today so far next to the same hours yesterday. since: when today began where the person is */
  today: personalApi
    .route({ method: "GET", path: "/admin/workbench/today" })
    .input(z.object({ since: z.date() }))
    .output(z.array(z.object({ key: z.string(), value: z.int(), previous: z.int() }))),
  /** The last seven days, newest first */
  news: personalApi
    .route({ method: "GET", path: "/admin/workbench/news" })
    .output(z.array(z.object({ id: z.string(), kind: NewsKind, title: z.string(), at: z.date() }))),
  /** Paths of the console pages the person picked. null: they haven't chosen any yet */
  shortcuts: personalApi
    .route({ method: "GET", path: "/admin/workbench/shortcuts" })
    .output(z.array(z.string()).nullable()),
  setShortcuts: personalApi
    .route({ method: "PUT", path: "/admin/workbench/shortcuts" })
    .input(z.object({ paths: z.array(z.string().max(100)).max(10) }))
    .output(ok),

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

  events: personalApi
    .route({ method: "GET", path: "/admin/workbench/events" })
    .input(z.object({ from: z.date(), to: z.date() }))
    .output(z.array(Event)),
  addEvent: personalApi
    .route({ method: "POST", path: "/admin/workbench/events" })
    .input(EventInput)
    .output(Event),
  updateEvent: personalApi
    .route({ method: "PUT", path: "/admin/workbench/events/{id}" })
    .input(EventInput.extend({ id: z.string() }))
    .output(Event),
  removeEvent: personalApi
    .route({ method: "DELETE", path: "/admin/workbench/events/{id}" })
    .input(idInput)
    .output(ok),
}
