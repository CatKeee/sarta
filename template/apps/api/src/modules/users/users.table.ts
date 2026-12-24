import { bool, id, index, str, table, time } from "../../core/db/columns.ts"

const created = () =>
  time()
    .notNull()
    .$defaultFn(() => new Date())
const updated = () =>
  time()
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date())

/** Website users. Field names follow better-auth; keep business data in your own tables, linked by userId */
export const users = table(
  "users",
  {
    id: id(),
    name: str().notNull(),
    email: str().notNull().unique(),
    emailVerified: bool().notNull().default(false),
    image: str(),
    disabled: bool().notNull().default(false),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("users_created_idx").on(t.createdAt)],
)
export const userSessions = table(
  "user_sessions",
  {
    id: id(),
    userId: str()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: str().notNull().unique(),
    expiresAt: time().notNull(),
    ipAddress: str(),
    userAgent: str(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("user_sessions_user_idx").on(t.userId)],
)
export const userAccounts = table(
  "user_accounts",
  {
    id: id(),
    userId: str()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: str().notNull(),
    providerId: str().notNull(),
    password: str(),
    accessToken: str(),
    refreshToken: str(),
    idToken: str(),
    accessTokenExpiresAt: time(),
    refreshTokenExpiresAt: time(),
    scope: str(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("user_accounts_user_idx").on(t.userId)],
)
export const userVerifications = table(
  "user_verifications",
  {
    id: id(),
    identifier: str().notNull(),
    value: str().notNull(),
    expiresAt: time().notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("user_verifications_identifier_idx").on(t.identifier)],
)
