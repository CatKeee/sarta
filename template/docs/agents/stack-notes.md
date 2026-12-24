# Version notes

Only what is easy to get wrong from memory. When unsure, check the types and docs in `node_modules` instead of guessing.

**Language and tools**
- Node ≥ 24 runs `.ts` directly without compiling, so relative imports need the `.ts` / `.tsx` extension, and `enum`, `namespace` and constructor parameter properties don't work.
<!-- #if web -->
- `apps/web` is bundled by Next; imports there have no extension.
<!-- #endif -->
- zod 4: `z.email()`, `z.url()` and `z.int()` are top-level functions, not `z.string().email()`.
- Linting and formatting use oxlint and oxfmt. There is no ESLint or Prettier.

**UI**
- shadcn components are built on Base UI, not Radix: there is no `asChild`, use `render={<Link href="/" />}`. Add `nativeButton={false}` when a button renders as a link.
- Tailwind 4: there is no `tailwind.config`; theme variables are in `packages/ui/src/styles/globals.css`.
- To add a shadcn component, run `pnpm dlx shadcn@latest add component-name` in `packages/ui` and keep the existing configuration.
<!-- #if web || docs-site -->

**Next.js 16**
- The middleware file is `proxy.ts`, not `middleware.ts`.
- `params`, `searchParams`, `cookies()` and `headers()` are promises and need `await`. Page props use the global `PageProps<"/[locale]/path">`.
- Import `Link`, `redirect` and `useRouter` for internal links from `@/i18n/routing`, not `next/link` or `next/navigation`, or the language prefix is lost.
- When starting it yourself, `HOSTNAME` must be `localhost` or `0.0.0.0`; `127.0.0.1` causes an endless redirect.
<!-- #endif -->
<!-- #if docs-embedded || docs-site -->
- Fumadocs 17: get the body with `const { body, toc } = await page.data.load()`; `page.data.body` can't be read directly.
<!-- #endif -->
<!-- #if backend -->

**Backend**
- oRPC: contracts use `@orpc/contract`, implementations `os.admin.module.method.handler()`. Raise errors with `appError("CODE", status)`; don't build a Response by hand.
- better-auth has two instances: staff at `/api/auth/admin` and website users at `/api/auth/app`. Their tables, cookies and permissions are separate.
- Drizzle uses the 0.45 syntax; column names become snake_case automatically, so don't write them.
<!-- #endif -->
<!-- #if ai -->

**AI SDK 7**
- The system prompt parameter is `instructions`, not `system`. Chat endpoints return `toUIMessageStreamResponse()`; `useChat` in the frontend uses `DefaultChatTransport`.
- `convertToModelMessages()` is asynchronous and needs `await`.
<!-- #endif -->
<!-- #if electron -->

**Electron**
- The main process and preload script are bundled as CommonJS (`.cjs`) and use `__dirname`. The UI loads from `app://bundle`, not `file://`.
<!-- #endif -->
<!-- #if tauri -->

**Tauri 2**
- Commands are in `src-tauri/src/lib.rs`. A new plugin also needs `src-tauri/capabilities/default.json`, or it fails at runtime for lack of permission.
<!-- #endif -->
