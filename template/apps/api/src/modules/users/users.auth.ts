import { matchLocale, translator } from "@app/i18n"
import { APIError, betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { bearer } from "better-auth/plugins"
import { eq } from "drizzle-orm"
import { sharedAuthOptions } from "../../core/auth/shared.ts"
import { deriveKey } from "../../core/crypto.ts"
import { dialect } from "../../core/db/columns.ts"
import { db } from "../../core/db/index.ts"
import { env } from "../../core/env.ts"
import { logger } from "../../core/logger.ts"
import { sendMail } from "../../core/mail.ts"
import type { AppUser } from "../../core/rpc.ts"
import { getSetting } from "../../core/settings.ts"
import { userAccounts, users, userSessions, userVerifications } from "./users.table.ts"

const send = (kind: "verify" | "reset", to: string, url: string, request?: Request) => {
  const t = translator(
    matchLocale(request?.headers.get("x-locale") ?? request?.headers.get("accept-language")),
    "emails",
  )
  // Don't wait for the result: response time would reveal whether the address exists
  void sendMail({
    to,
    subject: t(`${kind}.subject`),
    text: t(`${kind}.text`),
    action: { label: t(`${kind}.action`), url },
  }).catch((err) => logger.error({ err }, "Could not send the email"))
}

const social = (id: string, secret: string) =>
  id && secret ? { clientId: id, clientSecret: secret } : undefined
const github = social(env.GITHUB_CLIENT_ID, env.GITHUB_CLIENT_SECRET)
const google = social(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET)

/** Website user login, fully separate from staff. The desktop app uses bearer tokens */
export const userAuth = betterAuth({
  ...sharedAuthOptions(env.WEB_URL, "user"),
  basePath: "/api/auth/app",
  secret: deriveKey("user-auth").toString("hex"),
  database: drizzleAdapter(db, {
    provider: dialect,
    schema: { user: users, session: userSessions, account: userAccounts, verification: userVerifications },
  }),
  user: { additionalFields: { disabled: { type: "boolean", input: false } } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: env.REQUIRE_EMAIL_VERIFICATION,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }, request) => send("reset", user.email, url, request),
  },
  emailVerification: {
    sendOnSignUp: env.REQUIRE_EMAIL_VERIFICATION,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }, request) => send("verify", user.email, url, request),
  },
  socialProviders: { ...(github && { github }), ...(google && { google }) },
  plugins: [bearer()],
  databaseHooks: {
    user: {
      create: {
        before: async () => {
          if (!(await getSetting("users.allowSignup")))
            throw new APIError("FORBIDDEN", { code: "SIGNUP_DISABLED", message: "Sign-up is disabled" })
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const [row] = await db
            .select({ disabled: users.disabled })
            .from(users)
            .where(eq(users.id, session.userId))
          if (!row || row.disabled)
            throw new APIError("FORBIDDEN", { code: "ACCOUNT_DISABLED", message: "Account disabled" })
        },
      },
    },
  },
})
export const socialProviders = [github && "github", google && "google"].filter(
  (p) => p !== undefined && p !== "",
) as string[]

export async function resolveUser(headers: Headers): Promise<AppUser | undefined> {
  const session = await userAuth.api.getSession({ headers })
  if (!session || session.user.disabled) return undefined
  const { id, name, email, emailVerified, createdAt } = session.user
  return { id, name, email, emailVerified, disabled: false, createdAt }
}
