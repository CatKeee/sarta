import { createHash } from "node:crypto"
import { and, eq, gt } from "drizzle-orm"
import { randomToken, safeEqual, sha256 } from "../../core/crypto.ts"
import { db } from "../../core/db/index.ts"
import { appError } from "../../core/errors.ts"
import { userAuth } from "../users/users.auth.ts"
import { userVerifications } from "../users/users.table.ts"

/** The code is valid for 2 minutes, works once, and needs the verifier held by the app that started the login */
export async function issueCode(userId: string, challenge: string) {
  const code = randomToken()
  await db.insert(userVerifications).values({
    identifier: `desktop:${sha256(code)}`,
    value: JSON.stringify({ userId, challenge }),
    expiresAt: new Date(Date.now() + 120_000),
  })
  return code
}

export async function exchangeCode(code: string, verifier: string) {
  const [row] = await db
    .delete(userVerifications)
    .where(
      and(
        eq(userVerifications.identifier, `desktop:${sha256(code)}`),
        gt(userVerifications.expiresAt, new Date()),
      ),
    )
    .returning()
  if (!row) throw appError("DESKTOP_CODE_INVALID", 400)
  const { userId, challenge } = JSON.parse(row.value) as { userId: string; challenge: string }
  if (!safeEqual(createHash("sha256").update(verifier).digest("base64url"), challenge))
    throw appError("DESKTOP_CODE_INVALID", 400)
  const session = await (await userAuth.$context).internalAdapter.createSession(userId)
  return session.token
}
