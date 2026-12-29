# Business modules

Start with `pnpm new:module <plural> <singular> [Chinese name]`; don't create the files by hand.
<!-- #if posts -->
The complete example is the posts module: `packages/contract/src/modules/posts.ts`, `apps/api/src/modules/posts/` and `apps/console/src/routes/_app/posts/`. It covers a status flow, scheduled jobs, uploads, typed errors and tests.
<!-- #endif -->

## Files

| File | Responsibility |
|---|---|
| `packages/contract/src/modules/<module>.ts` | Exports `permissions`, `settings`, `admin`, `app` and `publicRoutes`, whichever apply |
| `apps/api/src/modules/<module>/<module>.table.ts` | Tables |
| `<module>.repo.ts` | The only place that touches the database: queries, pagination, reads and writes in transactions |
| `<module>.service.ts` | Business rules. Across modules, call the other module's service |
| `<module>.admin.ts` `<module>.app.ts` `<module>.public.ts` | API handlers, exported as `handlers`: read input, call the service, add audit details |
| `<module>.routes.ts` | Endpoints the contract can't express (uploads, streaming, third-party callbacks), exported as `routes` (Hono) |
| `<module>.jobs.ts` | Background jobs |
| `<module>.test.ts` | Tests |

The file name suffix decides how a file is collected. With `pnpm dev` running, new files take effect by themselves; otherwise run `pnpm gen`.

## API

- `adminApi(permission)` is for staff, `appApi` for signed-in website users, `publicApi` for anyone. The server refuses to start if a permission code is missing or misspelled.
- `personalApi` is for a staff member's own data, such as their to-dos: signing in is enough and nothing is written to the audit log. Put `staffOf(context).id` in the repo's condition.
- Every procedure has `.route({ method, path })`, `.input()` and `.output()`. Read-only ones use GET; all other methods are written to the audit log automatically. Name what was changed with `context.audit({ target: row.name })`.
- Website users may only touch their own data: put `userOf(context).id` in the repo's condition, never rely on an ID sent by the frontend alone.
- Lists use `listQuery.extend({...})` and `listOutput()`, with `paginate()` on the database side and `contains()` for text search.
- `.output()` is an allowlist: fields not listed aren't returned. Don't return whole rows for convenience.
- `*.routes.ts` skips the central checks. Console endpoints there must call `requireStaff(headers, permission)` and validate the body themselves.

## Permissions

A permission code is `resource:action`, declared in the contract's `permissions`. Then add the names of the resource and action to `packages/i18n/src/messages/*/permissions.json`. New permissions appear on the roles page by themselves, and super admins always have all of them.

## Errors

- For expected failures throw `appError("MODULE_REASON", status)` and add the text to `errors.json` in every language. The backend never returns sentences meant for people.
- Only declare `.errors()` in the contract when the frontend needs data attached to the error.
- For missing data use `found(row)`.

## Transactions and background jobs

- Wrap multiple writes in `db.transaction(async (tx) => …)` and use `tx` for every read and write inside. Don't call external services within a transaction.
- Define jobs with `defineJob` and queue them with `enqueue`; scheduled jobs add `schedule` (cron, UTC). Jobs run **at least once**: `handler` must be safe to repeat, and should check the current state again before acting.
- Pass a `dedupeKey` when the same work could be submitted twice.

## Tests

Use `apps/api/test/helpers.ts`: `signIn` signs in the super admin, `staffWith([permissions])` creates someone with limited access, `browser()` is an anonymous visitor. Cover at least the main flow, one business rule and one unauthorized attempt. The 401 / 403 of every console procedure already has a general test, so don't repeat it.
