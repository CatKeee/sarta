# Database

<!-- #if sqlite -->
With SQLite the data is in `data/app.db`. There is one writer at a time, so keep transactions short. Writing through the global `db` inside a transaction waits until it times out.
<!-- #endif -->
<!-- #if postgres -->
With PostgreSQL, `pnpm dev` starts `deploy/dev.yaml` in Docker when no database is reachable. Tests create a temporary database on the same server and drop it afterwards.
<!-- #endif -->

## Tables

- Import the column helpers from `apps/api/src/core/db/columns.ts`: `id` `str` `int` `bool` `json` `time` `table` `index` `uniqueIndex`. They are nullable; add `.notNull()` for required ones.
- Enums are `str().$type<"a" | "b">()`; the contract's zod schema guarantees valid values.
- Store money as integers in the smallest unit (cents). Store times with `time()`, which reads back as `Date`.
- Every table has `createdAt`, and `updatedAt` if rows can change. Index common filter and sort combinations. Uniqueness must come from a unique index, not from checking before writing.
- Foreign keys state what happens on delete. Data kept long term, such as logs and orders, never cascades.

## Migrations

1. Edit `*.table.ts` and run `pnpm db:generate --name description`.
2. **Open the generated SQL and check it**, especially for dropped columns, renames and new required columns. A rename is often detected as "drop and create", which loses data.
3. Migrations run at startup. Back up production first.

To add a required column to a table with data: add it as nullable and fill it in, then make it required in the next release. Never edit a committed migration.
