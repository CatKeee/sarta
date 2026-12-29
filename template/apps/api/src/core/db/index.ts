import path from "node:path"
import { and, count, gte, lte, sql, type AnyColumn, type SQL } from "drizzle-orm"
import { dialect } from "./columns.ts"
import * as d from "./driver.ts"

export const { db, closeDb, affected } = d
export const migrationsFolder = path.resolve(import.meta.dirname, "../../../migrations", dialect)
export const migrate = () => d.migrate(migrationsFolder)

/** Type of tx in a transaction callback; repo functions that support transactions take it as a parameter */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** Case-insensitive "contains" that behaves the same on both databases; % and _ are matched literally */
export const contains = (column: AnyColumn, text: string): SQL =>
  sql`lower(${column}) like ${`%${text.toLowerCase().replace(/[\\%_]/g, "\\$&")}%`} escape '\\'`

/** The period filter of a list. Both ends are included; without either it matches everything */
export const within = (column: AnyColumn, { from, to }: { from?: Date; to?: Date }) =>
  and(from ? gte(column, from) : undefined, to ? lte(column, to) : undefined)

/** Paginated query: fetches the page and the total in parallel */
export async function paginate<T>(
  { page, pageSize }: { page: number; pageSize: number },
  rows: (limit: number, offset: number) => PromiseLike<T[]>,
  total: PromiseLike<{ n: number }[]>,
) {
  const [items, [totals]] = await Promise.all([rows(pageSize, (page - 1) * pageSize), total])
  return { items, total: totals?.n ?? 0 }
}
export const countRows = { n: count() }
