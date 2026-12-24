import { parseArgs } from "node:util"
import { eq } from "drizzle-orm"
import { createFirstAdmin, setupRequired } from "./setup.ts"
import { createStaff, setStaffPassword } from "./core/auth/staff.ts"
import { randomToken } from "./core/crypto.ts"
import { closeDb, db, migrate } from "./core/db/index.ts"
import { staff } from "./core/db/schema.ts"

const usage = `Usage:
  pnpm cli migrate
  pnpm cli create-admin <email> [--password <password>]
  pnpm cli reset-password <email> [--password <password>] [--reset-2fa]
Without --password, a random one is generated and printed once`

const {
  positionals: [command, email],
  values,
} = parseArgs({
  allowPositionals: true,
  options: { password: { type: "string" }, "reset-2fa": { type: "boolean", default: false } },
})
const password = values.password ?? randomToken(12)

if (command === "migrate") await migrate()
else if (command === "create-admin" && email) {
  await migrate()
  const input = { name: email.split("@")[0]!, email, password }
  if (await setupRequired()) await createFirstAdmin(input)
  else await db.transaction((tx) => createStaff(tx, { ...input, isSuper: true }))
  console.log(`Created super admin ${email}, password: ${password}`)
} else if (command === "reset-password" && email) {
  const [row] = await db.select().from(staff).where(eq(staff.email, email.toLowerCase()))
  if (!row) throw new Error("No such account")
  await db.transaction((tx) => setStaffPassword(tx, row.id, password, values["reset-2fa"]))
  console.log(`Password reset. New password: ${password}`)
} else {
  console.log(usage)
  process.exitCode = 1
}
await closeDb()
// Open connections such as Redis would keep the process alive, so exit explicitly
process.exit()
