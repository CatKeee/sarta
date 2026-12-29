import { z } from "zod"
import {
  AUTHENTICATED,
  adminApi,
  defineSettings,
  idInput,
  imageUrl,
  listOutput,
  listQuery,
  ok,
  period,
  publicApi,
  // #if web
  webUrl,
  // #endif
} from "../base.ts"

export const permissions = ["dashboard:read", "job:read", "job:retry", "system:read"] as const

export const settings = defineSettings({
  "site.name": {
    group: "site",
    schema: z.string().trim().min(1).max(60),
    default: "",
    public: true,
    input: "text",
  },
  "site.description": {
    group: "site",
    schema: z.string().max(300),
    default: "",
    public: true,
    input: "textarea",
  },
  "site.logo": { group: "site", schema: imageUrl, default: "", public: true, input: "image" },
  /** Shown on dark backgrounds instead of site.logo */
  "site.logoDark": { group: "site", schema: imageUrl, default: "", public: true, input: "image" },
  "site.favicon": { group: "site", schema: imageUrl, default: "", public: true, input: "image" },
  "site.contactEmail": {
    group: "site",
    schema: z.union([z.email(), z.literal("")]),
    default: "",
    public: true,
    input: "text",
  },
  // #if web
  "seo.shareImage": { group: "seo", schema: imageUrl, default: "", public: true, input: "image" },
  "seo.indexing": { group: "seo", schema: z.boolean(), default: true, public: true, input: "switch" },
  "legal.copyright": {
    group: "legal",
    schema: z.string().max(200),
    default: "",
    public: true,
    input: "text",
  },
  "legal.termsUrl": { group: "legal", schema: webUrl, default: "", public: true, input: "text" },
  "legal.privacyUrl": { group: "legal", schema: webUrl, default: "", public: true, input: "text" },
  /** Websites hosted in mainland China must show their ICP number */
  "site.icp": { group: "legal", schema: z.string().max(60), default: "", public: true, input: "text" },
  // #endif
  "appearance.palette": {
    group: "appearance",
    schema: z.enum(["graphite", "blue", "pine", "iris", "clay", "paper"]),
    default: "graphite",
    public: true,
    input: "select",
    options: ["graphite", "blue", "pine", "iris", "clay", "paper"],
  },
  "appearance.mode": {
    group: "appearance",
    schema: z.enum(["system", "light", "dark"]),
    default: "system",
    public: true,
    input: "select",
    options: ["system", "light", "dark"],
  },
  "mail.host": { group: "mail", schema: z.string().max(200), default: "", input: "text" },
  "mail.port": { group: "mail", schema: z.int().min(1).max(65535), default: 465, input: "number" },
  "mail.user": { group: "mail", schema: z.string().max(200), default: "", input: "text" },
  "mail.password": {
    group: "mail",
    schema: z.string().max(500),
    default: "",
    secret: true,
    input: "password",
  },
  "mail.from": { group: "mail", schema: z.string().max(200), default: "", input: "text" },
  "audit.retentionDays": {
    group: "security",
    schema: z.int().min(1).max(3650),
    default: 180,
    input: "number",
  },
})

export const Job = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(["pending", "running", "done", "failed"]),
  attempts: z.int(),
  maxAttempts: z.int(),
  runAt: z.date(),
  lastError: z.string().nullable(),
  createdAt: z.date(),
  finishedAt: z.date().nullable(),
})

const Usage = z.object({ total: z.number(), used: z.number(), percent: z.number() })
/** One reading of the machine that answered the request. Sizes are in bytes, times in seconds */
export const HostMetrics = z.object({
  at: z.date(),
  host: z.string(),
  uptime: z.number(),
  processUptime: z.number(),
  cpu: z.object({ percent: z.number(), cores: z.int(), load: z.array(z.number()) }),
  memory: Usage.extend({ process: z.number() }),
  disk: Usage,
})
export const HostMetricsPoint = z.object({
  at: z.date(),
  cpu: z.number(),
  memory: z.number(),
  disk: z.number(),
})

export const publicRoutes = {
  /** Read by the website at startup: site name, default theme and other public settings */
  settings: publicApi
    .route({ method: "GET", path: "/public/settings" })
    .output(z.record(z.string(), z.unknown())),
  setupStatus: publicApi
    .route({ method: "GET", path: "/public/setup" })
    .output(z.object({ required: z.boolean() })),
  setup: publicApi
    .route({ method: "POST", path: "/public/setup" })
    .input(
      z.object({
        token: z.string().min(1),
        name: z.string().trim().min(1).max(60),
        email: z.email(),
        password: z.string().min(8).max(128),
        siteName: z.string().trim().min(1).max(60),
        palette: z.enum(["graphite", "blue", "pine", "iris", "clay", "paper"]),
        mode: z.enum(["system", "light", "dark"]),
      }),
    )
    .output(ok),
}

export const admin = {
  me: adminApi(AUTHENTICATED)
    .route({ method: "GET", path: "/admin/me" })
    .output(
      z.object({
        id: z.string(),
        name: z.string(),
        email: z.string(),
        isSuper: z.boolean(),
        twoFactorEnabled: z.boolean(),
        permissions: z.array(z.string()),
      }),
    ),
  /** dashboard:read opens the page. Each figure also needs the permission of the data it counts */
  dashboard: adminApi("dashboard:read")
    .route({ method: "GET", path: "/admin/dashboard" })
    .output(
      z.object({
        stats: z.array(z.object({ key: z.string(), value: z.number() })),
        /** null without audit:read */
        activity: z.array(z.object({ date: z.string(), count: z.int() })).nullable(),
      }),
    ),
  info: adminApi("system:read")
    .route({ method: "GET", path: "/admin/system" })
    .output(
      z.object({
        version: z.string(),
        node: z.string(),
        database: z.string(),
        storage: z.string(),
        cache: z.string(),
        host: z.string(),
        os: z.string(),
        arch: z.string(),
        cpuModel: z.string(),
        container: z.boolean(),
        /** Round trip of the simplest query */
        databaseMs: z.number(),
        files: z.object({ count: z.int(), bytes: z.number() }),
      }),
    ),
  metrics: adminApi("system:read")
    .route({ method: "GET", path: "/admin/system/metrics" })
    .output(HostMetrics),
  /** The last 24 hours, one point a minute. With several replicas, pass the host whose history you want */
  metricsHistory: adminApi("system:read")
    .route({ method: "GET", path: "/admin/system/metrics/history" })
    .input(z.object({ host: z.string().optional() }))
    .output(z.object({ host: z.string(), points: z.array(HostMetricsPoint) })),
  jobs: adminApi("job:read")
    .route({ method: "GET", path: "/admin/jobs" })
    .input(listQuery.extend({ ...period, status: Job.shape.status.optional() }))
    .output(listOutput(Job)),
  retryJob: adminApi("job:retry")
    .route({ method: "POST", path: "/admin/jobs/{id}/retry" })
    .input(idInput)
    .output(ok),
}
