import { bool, id, index, int, json, str, table, time, uniqueIndex } from "./columns.ts"

/** Platform tables. Business modules keep theirs in <module>.table.ts */
const created = () =>
  time()
    .notNull()
    .$defaultFn(() => new Date())
const updated = () =>
  time()
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date())

// ---- Staff (field names follow better-auth) ----
export const staff = table("staff", {
  id: id(),
  name: str().notNull(),
  email: str().notNull().unique(),
  emailVerified: bool().notNull().default(false),
  image: str(),
  twoFactorEnabled: bool().notNull().default(false),
  disabled: bool().notNull().default(false),
  isSuper: bool().notNull().default(false),
  createdAt: created(),
  updatedAt: updated(),
})
export const staffSessions = table(
  "staff_sessions",
  {
    id: id(),
    userId: str()
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    token: str().notNull().unique(),
    expiresAt: time().notNull(),
    ipAddress: str(),
    userAgent: str(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("staff_sessions_user_idx").on(t.userId)],
)
export const staffAccounts = table(
  "staff_accounts",
  {
    id: id(),
    userId: str()
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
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
  (t) => [index("staff_accounts_user_idx").on(t.userId)],
)
export const staffVerifications = table(
  "staff_verifications",
  {
    id: id(),
    identifier: str().notNull(),
    value: str().notNull(),
    expiresAt: time().notNull(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("staff_verifications_identifier_idx").on(t.identifier)],
)
export const staffTwoFactors = table(
  "staff_two_factors",
  {
    id: id(),
    userId: str()
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    secret: str().notNull(),
    backupCodes: str().notNull(),
    verified: bool().default(true),
    failedVerificationCount: int().default(0),
    lockedUntil: time(),
  },
  (t) => [index("staff_two_factors_user_idx").on(t.userId)],
)

// ---- Roles ----
export const roles = table("roles", {
  id: id(),
  name: str().notNull().unique(),
  description: str().notNull().default(""),
  permissions: json<string[]>().notNull(),
  createdAt: created(),
  updatedAt: updated(),
})
export const staffRoles = table(
  "staff_roles",
  {
    id: id(),
    staffId: str()
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    roleId: str()
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("staff_roles_unique").on(t.staffId, t.roleId)],
)

// ---- Other ----
export const settings = table("settings", {
  key: str().primaryKey(),
  /** Secrets are stored as ciphertext, everything else as is */
  value: json<unknown>().notNull(),
  updatedAt: updated(),
})
export const auditLogs = table(
  "audit_logs",
  {
    id: id(),
    /** No foreign key: log entries outlive the person */
    staffId: str().notNull(),
    staffName: str().notNull(),
    action: str().notNull(),
    target: str(),
    detail: json<Record<string, unknown>>().notNull(),
    ip: str(),
    requestId: str().notNull(),
    createdAt: created(),
  },
  (t) => [
    index("audit_logs_created_idx").on(t.createdAt),
    // The workbench shows people their own latest actions
    index("audit_logs_staff_created_idx").on(t.staffId, t.createdAt),
  ],
)
export const files = table(
  "files",
  {
    id: id(),
    /** local or s3: old files stay readable after switching storage */
    driver: str().notNull(),
    key: str().notNull(),
    name: str().notNull(),
    mime: str().notNull(),
    size: int().notNull(),
    sha256: str().notNull(),
    public: bool().notNull().default(false),
    /** Key of uploadPurposes in the contract */
    purpose: str().notNull().default("file"),
    /** pending: the browser is still sending it straight to S3 */
    status: str().$type<"pending" | "ready">().notNull().default("ready"),
    /** Who uploaded it. No foreign keys: files outlive people, and website users are an optional module */
    staffId: str(),
    userId: str(),
    createdAt: created(),
  },
  (t) => [index("files_created_idx").on(t.createdAt)],
)
/** One row per host and minute, kept for a day. Percentages are stored in tenths */
export const hostMetrics = table(
  "host_metrics",
  {
    id: id(),
    host: str().notNull(),
    at: time().notNull(),
    cpu: int().notNull(),
    memory: int().notNull(),
    disk: int().notNull(),
  },
  (t) => [index("host_metrics_host_at_idx").on(t.host, t.at)],
)
export const jobs = table(
  "jobs",
  {
    id: id(),
    name: str().notNull(),
    payload: json<unknown>().notNull(),
    status: str().$type<"pending" | "running" | "done" | "failed">().notNull().default("pending"),
    attempts: int().notNull().default(0),
    maxAttempts: int().notNull().default(5),
    runAt: time()
      .notNull()
      .$defaultFn(() => new Date()),
    /** Lease while running; if the process crashes, the job runs again once it expires */
    lockedUntil: time(),
    /** Dedupe key: a given key is only enqueued once */
    dedupeKey: str().unique(),
    lastError: str(),
    createdAt: created(),
    finishedAt: time(),
  },
  (t) => [index("jobs_due_idx").on(t.status, t.runAt)],
)
