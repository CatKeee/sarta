import { catalog } from "./catalog.ts"
import type { ReasoningDialect } from "./providers.ts"
import type { Reasoning } from "./types.ts"

const order = ["none", "minimal", "low", "medium", "high", "xhigh", "max"]

/** Picks the nearest level the catalog lists; sent as is when none are listed */
export function nearestEffort(level: string, supported?: string[]): string | undefined {
  if (!supported) return level
  const known = supported.filter((s) => order.includes(s) && s !== "none")
  if (known.length === 0) return undefined
  const want = order.indexOf(level)
  return known.reduce((a, b) =>
    Math.abs(order.indexOf(b) - want) < Math.abs(order.indexOf(a) - want) ? b : a,
  )
}

/** Reasoning parameters for OpenAI-compatible providers, translated into each one's request fields */
export function reasoningBody(
  dialect: ReasoningDialect,
  level: Reasoning,
  ref: string,
): Record<string, unknown> {
  const model = catalog[ref]
  if (level === "off") {
    if (model?.alwaysThinks) return {} // reasoning can't be turned off: send nothing to avoid a 400
    switch (dialect) {
      case "thinking":
        return { thinking: { type: "disabled" } }
      case "enable":
        return { enable_thinking: false }
      case "openrouter":
        return { reasoning: { enabled: false } }
      case "effort":
        return model?.efforts?.includes("none") ? { reasoning_effort: "none" } : {}
    }
  }
  const effort = nearestEffort(level, model?.efforts)
  switch (dialect) {
    case "thinking":
      // Only models with listed levels get reasoning_effort; the rest are just switched on or off
      return {
        thinking: { type: "enabled" },
        ...(model?.efforts && effort ? { reasoning_effort: effort } : {}),
      }
    case "enable":
      return { enable_thinking: true, ...(model?.efforts && effort ? { reasoning_effort: effort } : {}) }
    case "openrouter":
      return { reasoning: effort ? { effort } : { enabled: true } }
    case "effort":
      return effort ? { reasoning_effort: effort } : {}
  }
}

/** Merges extra parameters into the JSON body at the fetch layer: works for every protocol, whether or not the SDK knows the parameter */
export function withExtraBody(base: typeof fetch, extra?: Record<string, unknown>): typeof fetch {
  if (!extra || Object.keys(extra).length === 0) return base
  return (input, init) => {
    if (typeof init?.body !== "string") {
      if (init?.body instanceof FormData)
        for (const [k, v] of Object.entries(extra))
          init.body.set(k, typeof v === "string" ? v : JSON.stringify(v))
      return base(input, init)
    }
    let body: Record<string, unknown>
    try {
      body = JSON.parse(init.body)
    } catch {
      return base(input, init)
    }
    const headers = new Headers(init.headers)
    headers.delete("content-length")
    return base(input, { ...init, headers, body: JSON.stringify({ ...body, ...extra }) })
  }
}
