# Website

| Directory | Purpose |
|---|---|
| `apps/web/app/[locale]/(marketing)` | Public pages. Statically cached for 60 seconds, good for search engines |
<!-- #if users -->
| `apps/web/app/[locale]/(auth)` | Sign-in, sign-up, password reset |
| `apps/web/app/[locale]/(workspace)/app` | Workspace, visible after signing in |
<!-- #endif -->
<!-- #if docs-embedded -->
| `apps/web/content/docs` | Docs content. English in `xx.mdx`, Chinese in `xx.zh-CN.mdx` |
<!-- #endif -->

- Every product needs its own website; the home, features and about pages are only a starting point. Write them from `docs/product/brief.md` and don't keep the template's text or section order. The workspace keeps its shared layout.
- Navigation is in `apps/web/components/site-nav.ts`. The header, phone menu and footer all read it; `group` is the footer column.
- Inner pages start with `PageHeader` (`apps/web/components/page-header.tsx`).
<!-- #if posts -->
- Blog categories come from the posts themselves: a category appears once a published post in that language uses it.
<!-- #endif -->
<!-- #if users -->
- The workspace menu is in `apps/web/components/workspace-shell.tsx`.
<!-- #endif -->
- Public data: use `publicApi` (`apps/web/lib/server.ts`) in server components. Don't read cookies on public pages, or the whole page loses its cache.
<!-- #if users -->
- Workspace data: use `api.app.*` in the browser (`apps/web/lib/api.ts`), and `getUser()` on the server to check who is signed in. The real permission check is always in the backend.
<!-- #endif -->
- Every public page sets its title, description and language alternates with `pageMetadata()` and is added to `apps/web/app/sitemap.ts`.
- On static pages call `setRequestLocale(locale)` before using translations.
- The default language (English) has no prefix; Chinese is `/zh-CN/...`. Only the home page redirects by browser language.
- Write `"use client"` only where interaction is needed, as far down the tree as possible.
