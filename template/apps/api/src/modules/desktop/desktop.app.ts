import { os, userOf } from "../../core/rpc.ts"
import { issueCode } from "./desktop.service.ts"

export const handlers = {
  authorize: os.app.desktop.authorize.handler(async ({ input, context }) => ({
    code: await issueCode(userOf(context).id, input.challenge),
  })),
}
