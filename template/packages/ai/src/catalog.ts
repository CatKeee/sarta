import data from "./catalog.json" with { type: "json" }
import overrides from "./catalog.overrides.json" with { type: "json" }
import type { ModelKind } from "./types.ts"

/**
 * Model catalog: only for hints (search, cost estimates, retirement warnings, reasoning levels), never a restriction.
 * Models that aren't listed still work. Update with: pnpm --filter @app/ai sync
 */
export interface CatalogModel {
  name: string
  kind: ModelKind
  context?: number
  output?: number
  /** USD per million tokens: [input, output, cached input] */
  price?: number[]
  /** Supported reasoning levels; an empty array means always on, or only on/off */
  efforts?: string[]
  /** Reasoning can't be turned off */
  alwaysThinks?: boolean
  /** Deprecated, or a known retirement date */
  sunset?: string
}

export const catalog: Record<string, CatalogModel> = {
  ...(data.models as Record<string, CatalogModel>),
  ...(overrides.models as Record<string, CatalogModel>),
}
export const catalogDate = data.date

export function searchCatalog(filter: { q?: string; provider?: string; kind?: ModelKind }, limit = 50) {
  const q = filter.q?.toLowerCase() ?? ""
  return Object.entries(catalog)
    .filter(
      ([id, m]) =>
        (!filter.provider || id.startsWith(`${filter.provider}/`)) &&
        (!filter.kind || m.kind === filter.kind) &&
        (id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)),
    )
    .slice(0, limit)
    .map(([id, m]) => ({ id, ...m }))
}
