import { oc } from "@orpc/contract"
import { z } from "zod"

export type Audience = "admin" | "app" | "public"

export interface RouteMeta {
  audience: Audience
  /** Required for console procedures: a permission code, or AUTHENTICATED (any signed-in staff). The API refuses to start without it */
  permission?: string
  /** false keeps changes out of the audit log. Only for a person's own data, see personalApi */
  audit?: false
}

/** Any signed-in staff member may call it */
export const AUTHENTICATED = "*"

const base = oc.$meta<RouteMeta>({ audience: "public" })

/** Console procedure. permission must be declared in some module's permissions, or be AUTHENTICATED */
export const adminApi = (permission: string) => base.meta({ audience: "admin", permission })
/** For a staff member's own data, such as to-dos: any signed-in staff may call it, and nobody else can read it in the audit log */
export const personalApi = base.meta({ audience: "admin", permission: AUTHENTICATED, audit: false })
/** For signed-in website users */
export const appApi = base.meta({ audience: "app" })
/** For anyone */
export const publicApi = base.meta({ audience: "public" })

/** Common input of list procedures; add filters with .extend() */
export const listQuery = z.object({
  page: z.int().min(1).default(1),
  pageSize: z.int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
})

/** Add to a list's input to filter by time: listQuery.extend({ ...period }). Both ends are included */
export const period = { from: z.date().optional(), to: z.date().optional() }

export const listOutput = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item), total: z.int() })

export const idInput = z.object({ id: z.string().min(1) })
export const ok = z.object({ ok: z.literal(true) })

/** An uploaded file or an external https address; empty means none. Use it with input: "image" */
export const imageUrl = z
  .string()
  .regex(/^(\/api\/files\/[\w-]+|https:\/\/\S+)?$/)
  .max(500)
export const webUrl = z.union([z.url({ protocol: /^https?$/ }), z.literal("")])

export interface SettingDef<T = unknown> {
  /** Group on the settings page; the message key is settings.groups.<group> */
  group: string
  schema: z.ZodType<T>
  default: T
  /** Readable without signing in (through public.system.settings) */
  public?: boolean
  /** Stored encrypted; reads only tell whether it is set */
  secret?: boolean
  /** Control on the settings page. custom means it has its own page and is left out of the generated form */
  input: "text" | "textarea" | "number" | "switch" | "select" | "password" | "image" | "custom"
  options?: readonly string[]
}

export const defineSettings = <const T extends Record<string, SettingDef>>(settings: T) => settings
