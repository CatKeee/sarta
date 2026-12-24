import { APICallError } from "@ai-sdk/provider"

export class AiConfigError extends Error {
  override name = "AiConfigError"
}

/**
 * auth: invalid key, use the next one and rest this one for long; rate: rate-limited or out of quota, use the next key after a short rest;
 * transient: network or upstream failure, use the fallback model; fatal: the request itself is wrong and would fail anywhere, so throw
 */
export type Failure = "auth" | "rate" | "transient" | "fatal"

export function classify(error: unknown): Failure {
  if (error instanceof AiConfigError) return "transient"
  if (error instanceof Error && error.name === "AbortError") return "fatal"
  if (!APICallError.isInstance(error)) return error instanceof TypeError ? "transient" : "fatal"
  const status = error.statusCode
  if (status === undefined) return "transient"
  if (status === 401 || status === 403) return "auth"
  if (status === 402 || status === 429) return "rate"
  if (status === 408 || status >= 500) return "transient"
  return "fatal"
}

/** Short readable description. Auth failures leave out the response body so keys are never echoed */
export function describeError(error: unknown): string {
  const cause = (error as { lastError?: unknown })?.lastError ?? error
  if (!APICallError.isInstance(cause)) return cause instanceof Error ? cause.message : String(cause)
  if (cause.statusCode === 401 || cause.statusCode === 403)
    return `${cause.statusCode}: invalid API key or no permission`
  let detail = cause.responseBody ?? cause.message
  try {
    const json = JSON.parse(detail)
    detail = json.error?.message ?? json.message ?? json.error ?? detail
  } catch {}
  return `${cause.statusCode ?? "network"}: ${String(detail).slice(0, 300)}`
}
