import { count } from "drizzle-orm"
import { createStaff } from "./core/auth/staff.ts"
import { randomToken, safeEqual } from "./core/crypto.ts"
import { db } from "./core/db/index.ts"
import { settings, staff } from "./core/db/schema.ts"
import { env } from "./core/env.ts"
import { appError } from "./core/errors.ts"

/** First-time setup. The token is only printed in the startup log, so nobody else can claim the admin account on a public server */
let token = ""

export async function setupRequired() {
  const [row] = await db.select({ n: count() }).from(staff)
  return row!.n === 0
}

export async function createFirstAdmin(input: { name: string; email: string; password: string }) {
  await db.transaction(async (tx) => {
    // The primary key conflict lets only one concurrent submission succeed
    await tx
      .insert(settings)
      .values({ key: "system.initialized", value: true })
      .catch(() => {
        throw appError("SETUP_DONE", 409)
      })
    await createStaff(tx, { ...input, isSuper: true })
  })
}

export function checkSetupToken(input: string) {
  if (!token || !safeEqual(token, input.trim())) throw appError("SETUP_TOKEN_INVALID", 403)
}

export async function prepareSetup() {
  if (!(await setupRequired())) return
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    await createFirstAdmin({ name: "Admin", email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD })
    console.log(`\n  Created admin ${env.ADMIN_EMAIL}\n`)
    return
  }
  token = randomToken(18)
  console.log(`\n  First run: open this link to finish setup\n  ${env.ADMIN_URL}/setup?token=${token}\n`)
}
