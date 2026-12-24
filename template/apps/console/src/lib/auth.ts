import { createAuthClient } from "better-auth/react"
import { twoFactorClient } from "better-auth/client/plugins"

export const auth = createAuthClient({
  baseURL: `${location.origin}/api/auth/admin`,
  plugins: [twoFactorClient()],
})

/** better-auth reports failures in its return value; turn them into errors like every other call */
export async function unwrap<T>(
  promise: Promise<{ data: T; error: { code?: string; status?: number } | null }>,
): Promise<NonNullable<T>> {
  const { data, error } = await promise
  if (error)
    throw Object.assign(new Error(error.code), {
      code: error.status === 429 ? "TOO_MANY_REQUESTS" : (error.code ?? "INTERNAL_SERVER_ERROR"),
    })
  return data as NonNullable<T>
}
