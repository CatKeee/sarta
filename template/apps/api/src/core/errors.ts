import { ORPCError } from "@orpc/server"

/**
 * Business error. code is a stable string; the frontend looks up its text at errors.<code>.
 * Common codes: BAD_REQUEST, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT, TOO_MANY_REQUESTS
 */
export const appError = (code: string, status?: number, data?: Record<string, unknown>) =>
  new ORPCError(code, { ...(status ? { status } : {}), ...(data ? { data } : {}) })

export function found<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw appError("NOT_FOUND")
  return value
}
