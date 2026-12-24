import { os, userOf } from "../../core/rpc.ts"

export const handlers = {
  me: os.app.users.me.handler(({ context }) => userOf(context)),
}
