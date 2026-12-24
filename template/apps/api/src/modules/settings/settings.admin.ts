import { settings as defs, type SettingKey } from "@app/contract"
import { appError } from "../../core/errors.ts"
import { sendMail } from "../../core/mail.ts"
import { os, staffOf } from "../../core/rpc.ts"
import { adminSettings, publicSettings, updateSettings } from "../../core/settings.ts"
import { fileReferences } from "../../core/storage.ts"

// Logos and other images chosen in the settings
fileReferences.push(async (url) => (Object.values(await publicSettings()) as unknown[]).includes(url))

export const handlers = {
  get: os.admin.settings.get.handler(() => adminSettings()),
  update: os.admin.settings.update.handler(async ({ input, context }) => {
    // Custom settings have their own procedures and permissions, which must not be bypassed here
    const blocked = Object.keys(input.values).find((k) => defs[k as SettingKey]?.input === "custom")
    if (blocked) throw appError("FORBIDDEN")
    await updateSettings(input.values)
    const shown = Object.entries(input.values).map(([k, v]) => [k, defs[k as SettingKey]?.secret ? "***" : v])
    context.audit({
      target: Object.keys(input.values).join(", "),
      detail: { values: Object.fromEntries(shown) },
    })
    return { ok: true as const }
  }),
  testMail: os.admin.settings.testMail.handler(async ({ input, context }) => {
    await sendMail({ to: input.to, subject: "SMTP test", text: `Sent by ${staffOf(context).name}.` })
    return { ok: true as const }
  }),
}
