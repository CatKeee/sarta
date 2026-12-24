import { cache } from "./cache.ts"
import { appError } from "./errors.ts"

/** Fixed-window rate limit. The key must include the purpose and the subject, e.g. `setup:${ip}` */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  if ((await cache.incr(`rl:${key}`, windowSeconds)) > limit) throw appError("TOO_MANY_REQUESTS")
}
