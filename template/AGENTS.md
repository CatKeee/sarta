# Project guide

Read this page first, then the one document in the reading list that fits your task. You don't need to read them all. Technical choices are recorded in `starter.json`, product goals in `docs/product/brief.md`.

## Structure

| Path | Contents |
|---|---|
<!-- #if backend -->
| `apps/api` | Backend: Hono + oRPC + Drizzle, TypeScript run directly by Node |
| `apps/console` | Admin console: Vite + React + TanStack Router |
<!-- #endif -->
<!-- #if web -->
| `apps/web` | Website: Next.js, with public pages, sign-in and the workspace |
<!-- #endif -->
<!-- #if docs-site -->
| `apps/docs` | Separate docs site: Fumadocs |
<!-- #endif -->
<!-- #if tauri -->
| `apps/desktop-tauri` | Desktop shell: Tauri |
<!-- #endif -->
<!-- #if electron -->
| `apps/desktop-electron` | Desktop shell: Electron |
<!-- #endif -->
<!-- #if desktop -->
| `packages/desktop-ui` | Desktop UI |
<!-- #endif -->
<!-- #if backend -->
| `packages/contract` | API contract: inputs, outputs, permissions, settings and error codes, shared by backend and frontends |
<!-- #endif -->
<!-- #if ai -->
| `packages/ai` | AI features, independent of the rest of the project |
<!-- #endif -->
| `packages/ui` | Components, forms, theme |
| `packages/i18n` | All text |
| `packages/config` | Product name and shared configuration |
<!-- #if backend -->
| `services/<name>` | Services in Python, Go or other languages, see `services/README.md` |
<!-- #endif -->

## Hard rules

<!-- #if backend -->
1. **Dependencies go one way**: API files → service → repo. Only the repo touches the database. Services never touch HTTP and only throw `appError`.
2. **Adding a feature means adding files.** Modules, menus, permissions and settings are collected automatically. Don't create central registries and don't edit `*.gen.ts`.
3. **Write the contract first.** Console procedures declare their permission with `adminApi("resource:action")` and the backend checks it centrally. `useCan` in the frontend only hides things.
4. **Tables only use the column helpers exported by `core/db/columns.ts`.** After changing a table, run `pnpm db:generate --name description`. Never edit or delete a committed migration.
5. **Secrets go in encrypted settings or environment variables**, never in code, logs or the frontend. Fetch user-supplied URLs with `safeFetch` only.
<!-- #endif -->
<!-- #if ai -->
6. **AI is only called through `ai` in `apps/api/src/ai.ts`.** Business code uses purpose aliases (`smart`, `fast`), never model IDs or provider SDKs.
<!-- #endif -->
7. **All UI text goes through i18n**, written in every language (`en` and `zh-CN`) at the same time. Colors only use theme variables (`bg-card`, `text-muted-foreground` and so on), never literal values.
8. **Look for an existing component first**: `packages/ui/src/components`, `packages/ui/src/blocks` and each app's own components directory. Create one only if there is none.
9. **Dependency versions only live in the catalog in `pnpm-workspace.yaml`**; packages write `"catalog:"`. Before adding a dependency, make sure the existing ones can't do the job.
10. No unused abstractions, parameters or compatibility code. Comments only explain why. Code, comments and docs are in English.

## Reading list

| Task | Read first |
|---|---|
| Any task that writes code | `docs/agents/stack-notes.md`: how the current versions differ from common older usage |
<!-- #if backend -->
| Business modules, API, permissions, background jobs | `docs/agents/module.md` |
| Console pages | `docs/agents/console.md` |
| Tables and migrations | `docs/agents/database.md` |
| Settings, files, email, cache | `docs/agents/platform.md` |
<!-- #endif -->
<!-- #if web -->
| Website and workspace pages | `docs/agents/web.md` |
<!-- #endif -->
<!-- #if ai -->
| AI features, prompts, new providers | `docs/agents/ai.md` |
<!-- #endif -->
<!-- #if desktop -->
| Desktop app | `docs/agents/desktop.md` |
<!-- #endif -->
| Styling, theme, interaction details | `docs/agents/design.md` |
<!-- #if backend -->
| Deployment | `docs/deployment/README.md` |
<!-- #endif -->

Skills are in `.claude/skills/`. If your tool doesn't support skills, read the `SKILL.md` inside: `kickoff` turns the product brief into a plan, `handoff-check` reviews work before handing it over, and with a backend `new-module` adds a module.

## Commands

```sh
<!-- #if backend -->
pnpm dev                                    # start every service; creates .env the first time
pnpm new:module products product            # create a working module
pnpm db:generate --name add-products        # create a migration; it runs at startup
pnpm cli reset-password a@b.com             # command line tools; run without arguments for usage
<!-- #endif -->
<!-- #if desktop -->
pnpm dev:desktop
<!-- #endif -->
pnpm format
pnpm verify                                 # format, lint, messages, docs, types, tests
```

## Definition of done

- `pnpm verify` passes completely. Fix failures; don't skip or delete checks, or loosen rules.
- New business rules and permissions have tests. UI changes were actually opened and looked at: light and dark, phone width, empty, loading and error states.
- New conventions go into the matching document, replacing what they supersede. Don't append a changelog.
- When reporting, say what you did, what you didn't, and what you haven't verified.
