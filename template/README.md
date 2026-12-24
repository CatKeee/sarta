# Sarta

<!-- #if backend -->
## Getting started

Requires Node 24 or later and pnpm.
<!-- #if postgres -->
Without a local PostgreSQL you also need Docker; `pnpm dev` starts a development database for you.
<!-- #endif -->

```sh
pnpm install
pnpm dev
```

The first run prints a setup link in the terminal. Open it to create the admin account.

| Address | Contents |
|---|---|
| http://localhost:5173 | Admin console |
<!-- #if web -->
| http://localhost:3000 | Website |
<!-- #endif -->
<!-- #if docs-site -->
| http://localhost:3002 | Docs site |
<!-- #endif -->
| http://localhost:3001/api/openapi.json | API reference (development only) |

<!-- #endif -->
<!-- #if desktop -->
## Desktop app

```sh
pnpm install
pnpm dev:desktop        # development
pnpm desktop:build      # build installers without uploading
```

<!-- #if tauri -->
Install [Rust and the system dependencies](https://v2.tauri.app/start/prerequisites/) first.
<!-- #endif -->
<!-- #if updates -->
For releases see [docs/desktop-release.md](docs/desktop-release.md).
<!-- #endif -->

<!-- #endif -->
## Languages

The UI is in English (default) and Simplified Chinese, chosen by browser language. Text lives in `packages/i18n/src/messages`. To change the default or add a language, edit `packages/i18n/src/index.ts`.

## Building with AI

1. Fill in [docs/product/brief.md](docs/product/brief.md).
2. Ask your AI agent to run the `kickoff` skill, and confirm its plan.
3. Build step by step; each step is done when `pnpm verify` passes.

The rules start in [AGENTS.md](AGENTS.md).
<!-- #if backend -->

## Deployment

See [docs/deployment](docs/deployment/README.md).
<!-- #endif -->
