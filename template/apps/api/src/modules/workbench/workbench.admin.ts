import { os, staffOf } from "../../core/rpc.ts"
import * as service from "./workbench.service.ts"

const ok = { ok: true as const }

export const handlers = {
  today: os.admin.workbench.today.handler(({ input, context }) =>
    service.today(staffOf(context), input.since),
  ),
  news: os.admin.workbench.news.handler(({ context }) => service.news(staffOf(context))),
  shortcuts: os.admin.workbench.shortcuts.handler(({ context }) => service.shortcuts(staffOf(context).id)),
  setShortcuts: os.admin.workbench.setShortcuts.handler(async ({ input, context }) => {
    await service.setShortcuts(staffOf(context).id, input.paths)
    return ok
  }),

  todos: os.admin.workbench.todos.handler(({ context }) => service.listTodos(staffOf(context).id)),
  addTodo: os.admin.workbench.addTodo.handler(({ input, context }) =>
    service.addTodo(staffOf(context).id, input.title),
  ),
  updateTodo: os.admin.workbench.updateTodo.handler(({ input: { id, ...values }, context }) =>
    service.updateTodo(staffOf(context).id, id, values),
  ),
  removeTodo: os.admin.workbench.removeTodo.handler(async ({ input, context }) => {
    await service.removeTodo(staffOf(context).id, input.id)
    return ok
  }),
  clearDone: os.admin.workbench.clearDone.handler(async ({ context }) => {
    await service.clearDone(staffOf(context).id)
    return ok
  }),

  events: os.admin.workbench.events.handler(({ input, context }) =>
    service.listEvents(staffOf(context).id, input),
  ),
  addEvent: os.admin.workbench.addEvent.handler(({ input, context }) =>
    service.addEvent(staffOf(context).id, input),
  ),
  updateEvent: os.admin.workbench.updateEvent.handler(({ input: { id, ...values }, context }) =>
    service.updateEvent(staffOf(context).id, id, values),
  ),
  removeEvent: os.admin.workbench.removeEvent.handler(async ({ input, context }) => {
    await service.removeEvent(staffOf(context).id, input.id)
    return ok
  }),
}
