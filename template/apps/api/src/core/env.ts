import path from "node:path"
import { z } from "zod"

/** The only place that reads environment variables. Missing or invalid values stop startup. Keep .env.example in sync */
const url = z.url().transform((u) => u.replace(/\/$/, ""))
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_HOST: z.string().default("0.0.0.0"),
  API_PORT: z.coerce.number().int().default(3001),
  /** Encrypts stored secrets and signs sessions. After changing it, saved secrets must be entered again */
  APP_SECRET: z.string().min(32, "At least 32 characters. Generate one with: openssl rand -hex 32"),
  /** Public address of the console */
  ADMIN_URL: url.default("http://localhost:5173"),
  /** Public address of the website */
  WEB_URL: url.default("http://localhost:3000"),
  /** Address used in external links such as update packages; defaults to ADMIN_URL */
  PUBLIC_API_URL: z
    .string()
    .default("")
    .transform((u) => u.replace(/\/$/, "")),
  DATABASE_URL: z.string().default(""),
  DATA_DIR: z.string().default(path.resolve(import.meta.dirname, "../../../../data")),
  // #if redis
  REDIS_URL: z.string().default(""),
  // #endif
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).default("info"),
  /** Reverse proxies that connect to the API directly; X-Forwarded-For is only trusted from these addresses */
  TRUSTED_PROXIES: z.string().default("127.0.0.1/8,::1/128,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"),
  MAX_UPLOAD_MB: z.coerce.number().int().default(1024),
  AUTO_MIGRATE: z.stringbool().default(true),
  CONSOLE_DIST: z.string().default(path.resolve(import.meta.dirname, "../../../console/dist")),
  /** Create the first admin automatically and skip web setup */
  ADMIN_EMAIL: z.union([z.email(), z.literal("")]).default(""),
  ADMIN_PASSWORD: z.string().default(""),
  S3_ENDPOINT: z.string().default(""),
  S3_BUCKET: z.string().default(""),
  S3_REGION: z.string().default("auto"),
  S3_ACCESS_KEY_ID: z.string().default(""),
  S3_SECRET_ACCESS_KEY: z.string().default(""),
  /** Self-hosted storage such as MinIO usually needs addresses like host/bucket instead of bucket.host */
  S3_FORCE_PATH_STYLE: z.stringbool().default(false),
  /** Browsers send console uploads straight to the bucket. The bucket must allow PUT from ADMIN_URL (CORS) */
  S3_DIRECT_UPLOAD: z.stringbool().default(false),
  // #if users
  REQUIRE_EMAIL_VERIFICATION: z.stringbool().default(false),
  // #endif
  // #if releases
  /** Lets CI upload desktop installers; leave empty to disable the endpoint */
  RELEASE_TOKEN: z.union([z.string().min(32, "At least 32 characters"), z.literal("")]).default(""),
  // #endif
  // #if users
  GITHUB_CLIENT_ID: z.string().default(""),
  GITHUB_CLIENT_SECRET: z.string().default(""),
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  // #endif
})

// A key left empty in .env (KEY=) counts as not set
const input = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""))
const parsed = schema.safeParse(input)
if (!parsed.success) {
  console.error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`)
  process.exit(1)
}
export const env = parsed.data
export const isProd = env.NODE_ENV === "production"
