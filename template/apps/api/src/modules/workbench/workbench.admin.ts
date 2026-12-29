import { os, staffOf } from "../../core/rpc.ts"
import * as service from "./workbench.service.ts"

export const handlers = {
  overview: os.admin.workbench.overview.handler(({ context }) => service.overview(staffOf(context).id)),
  todos: os.admin.workbench.todos.handler(({ context }) => service.listTodos(staffOf(context).id)),
  addTodo: os.admin.workbench.addTodo.handler(({ input, context }) =>
    service.addTodo(staffOf(context).id, input.title),
  ),
  updateTodo: os.admin.workbench.updateTodo.handler(({ input: { id, ...values }, context }) =>
    service.updateTodo(staffOf(context).id, id, values),
  ),
  removeTodo: os.admin.workbench.removeTodo.handler(async ({ input, context }) => {
    await service.removeTodo(staffOf(context).id, input.id)
    return { ok: true as const }
  }),
  clearDone: os.admin.workbench.clearDone.handler(async ({ context }) => {
    await service.clearDone(staffOf(context).id)
    return { ok: true as const }
  }),
}
