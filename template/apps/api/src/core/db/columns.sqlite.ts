import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core"

/** Tables only use the helpers exported here, so business code doesn't care which database is in use */
export const dialect: "sqlite" | "pg" = "sqlite"
export const table = sqliteTable
export { index, uniqueIndex }
export const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())
export const str = () => text()
export const int = () => integer()
export const bool = () => integer({ mode: "boolean" })
export const json = <T>() => text({ mode: "json" }).$type<T>()
export const time = () => integer({ mode: "timestamp_ms" })
