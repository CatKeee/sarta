# Sarta

English | [简体中文](README.zh-CN.md)

Sarta generates a TypeScript project from the features you choose. Start with an admin console, a website, an AI app or a local desktop app. The generator removes unused modules and their dependencies before it hands you the code.

## Quick start

Install Node.js 24 or later, pnpm and Git. Run the following command in the directory where you keep your projects.

```sh
pnpm create sarta my-app
```

You can also run `npx create-sarta@latest my-app`. The generator asks which features you need, installs dependencies and initializes a Git repository.

```sh
cd my-app
pnpm dev
```

Open the setup link printed in the terminal to create your first admin account. For a local desktop app, run `pnpm dev:desktop` instead. Tauri also requires Rust and the system dependencies for your platform.

## Presets

| Preset | Starting point | Database |
|---|---|---|
| `admin` | API and admin console | SQLite |
| `site` | Admin console, public website and blog | SQLite |
| `ai` | Website, admin console, accounts, workspace, AI and docs | PostgreSQL |
| `desktop` | Local Tauri app without a backend | None |

Customize any preset interactively or pass flags. For example, to add a Tauri client to the AI preset and use SQLite locally, run

```sh
pnpm create sarta my-app --preset ai --db sqlite --desktop tauri --yes
```

Run `npx create-sarta@latest --help` for all options. Use `--no-install` to generate the files without installing dependencies. Use `--mirror` to configure package and container mirrors in China.

![Sarta website](https://raw.githubusercontent.com/CatKeee/sarta/main/docs/images/website.png)

| Site settings | Personal appearance |
|---|---|
| ![Site settings](https://raw.githubusercontent.com/CatKeee/sarta/main/docs/images/console-settings.png) | ![Appearance dialog](https://raw.githubusercontent.com/CatKeee/sarta/main/docs/images/console-appearance.png) |

## What you can include

- **Admin console** with staff accounts, roles, permissions, site settings, background jobs, audit logs, server monitoring and two-factor authentication.
- **File uploads** to local disk or S3-compatible storage, with type and size checks and optional direct uploads from the browser.
- **Website** with public pages, a blog, documentation, user accounts and a workspace.
- **AI** for chat, images, speech, video, embeddings and reranking. Change models, keys and fallbacks in the console.
- **Desktop app** using Tauri or Electron. Add a backend for release management, staged rollouts and automatic updates.
- **Six color palettes** with light and dark modes, plus English and Simplified Chinese translations.
- **Deployment files** for Docker, systemd, PM2, Caddy and nginx.
- **Guidance for coding agents** in `AGENTS.md`, task guides and skills. Run `pnpm verify` to check the generated project.

Sarta uses Hono, oRPC, Drizzle, Better Auth, React, TanStack Router, Next.js, Tailwind CSS and shadcn/ui.

## Run from source

To use the generator directly from GitHub, clone the repository and run its CLI.

```sh
git clone https://github.com/CatKeee/sarta.git
node sarta/cli/index.mjs my-app
```

### Move from SQLite to PostgreSQL

Commit your changes and back up your database first. From the directory containing the Sarta clone, run

```sh
node sarta/cli/to-postgres.mjs ./my-app 'postgres://user:password@host:5432/empty_database'
```

The script replaces database-specific files, regenerates migrations and copies data into an empty PostgreSQL database. Review the changes with `git diff`. Uploaded files stay in place.

## Testing and contributions

Development and testing take place on macOS. Windows and Linux desktop packaging, signed desktop releases, the final Electron update installation step and live calls to every AI provider remain unverified.

See the [contributing guide](CONTRIBUTING.md). Issues in English or Chinese are welcome.

## License

[MIT](LICENSE)
