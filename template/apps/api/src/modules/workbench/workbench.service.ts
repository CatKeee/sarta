import { appError, found } from "../../core/errors.ts"
import * as repo from "./workbench.repo.ts"

/** The list has no pages, so it needs an end */
const MAX_TODOS = 200

export async function overview(staffId: string) {
  const [roles, recent] = await Promise.all([repo.roleNames(staffId), repo.recentActions(staffId)])
  return { roles, recent }
}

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
