# Contributing

Bug reports, fixes and translations are welcome. For a larger feature, please open an issue first so we can agree on the approach. Issues can be written in English or Chinese.

When reporting a bug, include the generator command or the `options` from the project's `starter.json`, your operating system, and your Node version.

Never post keys, tokens or `.env` files in an issue.

## Layout

| Path | Contents |
|---|---|
| `template/` | The complete template with every feature. It runs on its own |
| `cli/` | The generator. It copies the template and removes what wasn't chosen; no third-party dependencies |

## Working on the template

You don't need a separate project to see your changes. From the repository root:

```sh
pnpm --dir template install    # once
pnpm dev                       # the full template with every feature
pnpm preview site --ai         # a generated project with only these parts
```

- `pnpm dev` is the everyday choice: edits hot reload.
- `pnpm preview [preset] [options]` shows what users get. It generates the project into `preview/`, signs you up as an admin, and copies each change you save in `template/` or `cli/` into the running project. Don't edit files in `preview/`; to start over, stop it and delete the directory.

Both use the same ports, so run one at a time.

The coding rules are in [template/AGENTS.md](template/AGENTS.md); they apply to people as well as AI agents.

- Choices inside a file use markers: `// #if ai` … `// #endif`, with `!`, `&&` and `||`. JSX, CSS, YAML and Markdown use their own comment syntax. Lines that are off in the template but on in generated projects are written as `//~ code`.
- Whole files, directories and JSON keys to remove are listed in `cli/manifest.mjs`. Dependencies nothing imports are dropped automatically.
- The available flags are in `flags()` in `cli/options.mjs`.
- Dependency versions live in the catalog in `template/pnpm-workspace.yaml`. Upgrade the AI SDK packages as a group.
- Write code, comments and docs in English. UI text needs every language. Chinese belongs in `template/packages/i18n/src/messages/zh-CN` and `*.zh-CN.mdx`; the generator tests check this.

## Before opening a pull request

```sh
cd template && pnpm verify
cd ../cli && node test.mjs
```

The second command generates 8 combinations, then checks and builds them. The PostgreSQL ones need a server where the test may create and drop temporary databases:

```sh
docker run -d --rm --name sarta-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=app -p 127.0.0.1:55432:5432 postgres:18-alpine
TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:55432/app node test.mjs
docker stop sarta-pg
```

While working on one area you can run a single combination, for example `node test.mjs site`.

## Check the npm package

From the repository root, run `pnpm test:package`. This packs the CLI and template together, installs the archive offline, and generates two projects with the installed executable. The root package version identifies the generator in each project's `starter.json`. Generated apps have their own version.

Keep `template/.gitignore` up to date. The pack scripts include a copy as `cli/gitignore` because npm excludes the original file. The CLI restores it in every generated project.

By contributing, you agree that your contribution is licensed under the MIT License.
