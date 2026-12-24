import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core"

/** Tables only use the helpers exported here, so business code doesn't care which database is in use */
export const dialect: "sqlite" | "pg" = "pg"
export const table = pgTable
export { index, uniqueIndex }
export const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())
export const str = () => text()
export const int = () => integer()
export const bool = () => boolean()
export const json = <T>() => jsonb().$type<T>()
export const time = () => timestamp({ withTimezone: true, mode: "date", precision: 3 })
