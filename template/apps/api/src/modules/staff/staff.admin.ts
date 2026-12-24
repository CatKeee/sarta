import { os, staffOf } from "../../core/rpc.ts"
import * as service from "./staff.service.ts"

const ok = { ok: true as const }

export const handlers = {
  list: os.admin.staff.list.handler(({ input }) => service.listStaff(input)),
  create: os.admin.staff.create.handler(async ({ input, context }) => {
    const row = await service.addStaff(staffOf(context), input)
    context.audit({ target: row.email })
    return { id: row.id }
  }),
  update: os.admin.staff.update.handler(async ({ input, context }) => {
    await service.updateStaff(staffOf(context), input)
    return ok
  }),
  resetPassword: os.admin.staff.resetPassword.handler(async ({ input, context }) => {
    await service.resetPassword(staffOf(context), input)
    return ok
  }),
  remove: os.admin.staff.remove.handler(async ({ input, context }) => {
    context.audit({ target: (await service.removeStaff(staffOf(context), input.id)).email })
    return ok
  }),
}
