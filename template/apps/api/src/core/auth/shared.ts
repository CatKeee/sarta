import type { BetterAuthOptions } from "better-auth"
import { env, isProd } from "../env.ts"

/** Header carrying the real IP, set by app.ts; a header of the same name from the client is overwritten */
export const CLIENT_IP_HEADER = "x-client-ip"

/** Origin matches the request host, or one of the configured site addresses */
export function isTrustedOrigin(origin: string, headers: Headers): boolean {
  if (origin === env.ADMIN_URL || origin === env.WEB_URL) return true
  const host = headers.get("x-forwarded-host") ?? headers.get("host")
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** Security options shared by the console and website logins. Tables, cookies and keys are separate */
export const sharedAuthOptions = (baseURL: string, cookiePrefix: string) =>
  ({
    baseURL,
    trustedOrigins: async (request?: Request) => {
      const origin = request?.headers.get("origin")
      return origin && isTrustedOrigin(origin, request!.headers) ? [origin] : []
    },
    session: { expiresIn: 7 * 86400, updateAge: 86400 },
    rateLimit: {
      enabled: env.NODE_ENV !== "test",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 300, max: 10 },
        "/sign-up/email": { window: 3600, max: 10 },
        "/request-password-reset": { window: 3600, max: 5 },
        "/two-factor/*": { window: 300, max: 10 },
      },
    },
    telemetry: { enabled: false },
    advanced: {
      cookiePrefix,
      useSecureCookies: isProd && baseURL.startsWith("https://"),
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
      database: { generateId: () => crypto.randomUUID() },
    },
  }) satisfies BetterAuthOptions
