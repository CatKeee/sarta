// #if redis
import { env } from "./env.ts"
// #endif

// #if redis
/** Short-lived cache and counters. In-process by default; shared between replicas when REDIS_URL is set */
// #endif
// #if !redis
//~ /** Short-lived cache and counters, kept in-process and cleared on restart. Switch to a Redis implementation for several replicas */
// #endif
export interface Cache {
  readonly driver: "memory" | "redis"
  get<T>(key: string): Promise<T | undefined>
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>
  del(...keys: string[]): Promise<void>
  /** Increments and returns the new value; the expiry is set on the first increment */
  incr(key: string, ttlSeconds: number): Promise<number>
}

function memoryCache(): Cache {
  const store = new Map<string, { value: unknown; expires: number }>()
  setInterval(() => {
    const now = Date.now()
    for (const [k, v] of store) if (v.expires < now) store.delete(k)
  }, 60_000).unref()
  const live = (key: string) => {
    const hit = store.get(key)
    return hit && hit.expires > Date.now() ? hit : undefined
  }
  return {
    driver: "memory",
    get: async <T>(key: string) => live(key)?.value as T | undefined,
    set: async (key, value, ttl) => void store.set(key, { value, expires: Date.now() + ttl * 1000 }),
    del: async (...keys) => keys.forEach((k) => store.delete(k)),
    async incr(key, ttl) {
      const hit = live(key)
      const value = ((hit?.value as number) ?? 0) + 1
      store.set(key, { value, expires: hit?.expires ?? Date.now() + ttl * 1000 })
      return value
    },
  }
}

// #if redis
async function redisCache(url: string): Promise<Cache> {
  const { Redis } = await import("ioredis")
  const redis = new Redis(url, { keyPrefix: "app:" })
  return {
    driver: "redis",
    async get<T>(key: string) {
      const raw = await redis.get(key)
      return raw === null ? undefined : (JSON.parse(raw) as T)
    },
    set: async (key, value, ttl) => void (await redis.set(key, JSON.stringify(value), "EX", ttl)),
    del: async (...keys) => void (keys.length && (await redis.del(...keys))),
    async incr(key, ttl) {
      const value = await redis.incr(key)
      if (value === 1) await redis.expire(key, ttl)
      return value
    },
  }
}

export const cache: Cache = env.REDIS_URL ? await redisCache(env.REDIS_URL) : memoryCache()
// #endif
// #if !redis
//~ export const cache: Cache = memoryCache()
// #endif
