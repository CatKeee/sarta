import type { StaffActor } from "../../core/auth/staff.ts"
import { appError, found } from "../../core/errors.ts"
import { newsSources, todayStats } from "../../core/workbench.ts"
import * as repo from "./workbench.repo.ts"

/** These lists have no pages, so they need an end */
const MAX_TODOS = 200
const MAX_EVENTS = 1000
const NEWS = 6
const DAY = 86_400_000

/** Only what the person's permissions cover is loaded at all */
export function today({ permissions }: StaffActor, since: Date) {
  const now = Date.now()
  // Whatever is sent, "today" is at most one day long
  const start = Math.min(Math.max(since.getTime(), now - DAY), now)
  return Promise.all(
    todayStats
      .filter((s) => permissions.has(s.permission))
      .toSorted((a, b) => a.order - b.order)
      .map(async ({ key, load }) => {
        const [value, previous] = await Promise.all([
          load(new Date(start), new Date(now)),
          load(new Date(start - DAY), new Date(now - DAY)),
        ])
        return { key, value, previous }
      }),
  )
}

export async function news({ permissions }: StaffActor) {
  const since = new Date(Date.now() - 7 * DAY)
  const lists = await Promise.all(
    newsSources
      .filter((s) => permissions.has(s.permission))
      .map(async ({ kind, load }) => (await load(since, NEWS)).map((item) => ({ ...item, kind }))),
  )
  return lists
    .flat()
    .toSorted((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, NEWS)
}

export const shortcuts = repo.shortcuts
export const setShortcuts = (staffId: string, paths: string[]) =>
  repo.saveShortcuts(staffId, [...new Set(paths)])

export const listTodos = repo.todos
export async function addTodo(staffId: string, title: string) {
  if ((await repo.countTodos(staffId)) >= MAX_TODOS) throw appError("TODO_LIMIT", 409)
  return repo.insertTodo(staffId, title)
}
export async function updateTodo(staffId: string, id: string, values: { title?: string; done?: boolean }) {
  if (values.title === undefined && values.done === undefined) throw appError("BAD_REQUEST", 400)
  return found(await repo.updateTodo(staffId, id, values))
}
export const removeTodo = async (staffId: string, id: string) => found(await repo.removeTodo(staffId, id))
export const clearDone = repo.clearDone

export const listEvents = repo.events
export async function addEvent(staffId: string, values: { title: string; startsAt: Date }) {
  if ((await repo.countEvents(staffId)) >= MAX_EVENTS) throw appError("EVENT_LIMIT", 409)
  return repo.insertEvent(staffId, values)
}
export const updateEvent = async (staffId: string, id: string, values: { title: string; startsAt: Date }) =>
  found(await repo.updateEvent(staffId, id, values))
export const removeEvent = async (staffId: string, id: string) => found(await repo.removeEvent(staffId, id))
