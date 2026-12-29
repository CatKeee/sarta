import { os, staffOf } from "../../core/rpc.ts"
import * as service from "./announcements.service.ts"

export const handlers = {
  list: os.admin.announcements.list.handler(({ input }) => service.listAnnouncements(input)),
  create: os.admin.announcements.create.handler(({ input, context }) => {
    context.audit({ target: input.title })
    return service.createAnnouncement(staffOf(context).name, input)
  }),
  update: os.admin.announcements.update.handler(({ input: { id, ...values }, context }) => {
    context.audit({ target: values.title })
    return service.updateAnnouncement(id, values)
  }),
  remove: os.admin.announcements.remove.handler(async ({ input, context }) => {
    context.audit({ target: (await service.removeAnnouncement(input.id)).title })
    return { ok: true as const }
  }),
  latest: os.admin.announcements.latest.handler(({ context }) => service.latest(staffOf(context).id)),
  markRead: os.admin.announcements.markRead.handler(async ({ input, context }) => {
    await service.markRead(input.id, staffOf(context).id)
    return { ok: true as const }
  }),
}
