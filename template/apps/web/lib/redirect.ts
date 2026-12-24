/** After signing in, only redirect within the site, to prevent phishing */
export function safePath(value: string | null | undefined, fallback: string): string {
  if (!value?.startsWith("/")) return fallback
  const url = new URL(value, "http://local")
  return url.origin === "http://local" ? url.pathname + url.search : fallback
}
