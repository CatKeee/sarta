/**
 * What to cut. Whole files and directories are listed here; choices inside a file use #if markers in the template.
 * After adding a feature to the template, register it here and run pnpm test.
 */
const web = "apps/web"
const page = `${web}/app/[locale]`
const message = (...names) => names.flatMap((n) => ["zh-CN", "en"].map((l) => `packages/i18n/src/messages/${l}/${n}.json`))
const module = (name) => [`apps/api/src/modules/${name}`, `packages/contract/src/modules/${name}.ts`]

export const paths = [
  ["backend", ["apps/api/migrations"]],
  ["!backend", ["apps/api", "apps/console", "apps/web", "apps/docs", "packages/contract", "packages/ai", "packages/config/desktop.json", "deploy", "compose.yaml", ".dockerignore", ".env.example", "scripts/new-module.mjs", "scripts/dev.mjs", "services", "docs/deployment", ...["module", "console", "database", "platform"].map((n) => `docs/agents/${n}.md`), ".claude/skills/new-module",
    ...message("about", "ai", "account", "announcements", "audit", "auth", "blog", "chat", "dashboard", "desktopAuth", "downloads", "emails", "features", "files", "home", "jobs", "nav", "permissions", "posts", "profile", "releases", "roles", "settings", "setup", "site", "staff", "system", "users", "workbench", "workspace")]],
  ["!web", [web, "docs/agents/web.md", "deploy/systemd/app-web.service", ...message("about", "account", "blog", "chat", "desktopAuth", "downloads", "features", "home", "site", "workspace")]],
  ["!docs-embedded", [`${page}/docs`, `${web}/app/docs-search`, `${web}/lib/docs.tsx`, `${web}/components/docs-provider.tsx`, `${web}/content`]],
  ["!docs-site", ["apps/docs", "deploy/systemd/app-docs.service"]],
  ["!users", [...module("users"), "apps/console/src/routes/_app/users.tsx", `${page}/(auth)`, `${page}/(workspace)`, ...["account-settings", "auth-forms", "session-link", "workspace-shell"].map((n) => `${web}/components/${n}.tsx`), `${web}/lib/auth.ts`, `${web}/lib/redirect.ts`, ...message("users", "account", "workspace", "emails")]],
  ["!login", [...module("desktop"), `${page}/desktop`, `${web}/components/desktop-authorize.tsx`, "packages/desktop-ui/src/account.tsx", ...message("desktopAuth")]],
  ["!ai", [...module("ai"), "docs/agents/ai.md", "packages/ai", "apps/api/src/ai.ts", "apps/api/src/ai-eval.ts", "apps/api/src/ai-doctor.ts", "apps/api/src/prompt.ts", "apps/api/prompts", "apps/api/src/modules/posts/posts.ai.routes.ts", "apps/console/src/routes/_app/ai.tsx", "apps/console/src/components/ai", ...message("ai")]],
  ["!(ai && web && users)", [`${page}/(workspace)/app/chat`, `${web}/components/chat.tsx`, ...message("chat")]],
  ["!posts", [...module("posts"), "apps/api/prompts/post-summary", "apps/console/src/routes/_app/posts", `${page}/(marketing)/blog`, `${web}/components/post-card.tsx`, ...message("posts", "blog")]],
  ["!releases", [...module("releases"), "apps/console/src/routes/_app/releases.tsx", `${page}/(marketing)/download`, `${web}/components/download-list.tsx`, "scripts/desktop-release.mjs", "docs/desktop-release.md", ...message("releases", "downloads")]],
  ["!updates", ["packages/desktop-ui/src/updates.tsx", "apps/desktop-electron/src/main/updates.ts"]],
  ["!desktop", ["packages/desktop-ui", "docs/agents/desktop.md", "packages/config/desktop.json", ...message("desktop")]],
  ["!tauri", ["apps/desktop-tauri"]],
  ["!electron", ["apps/desktop-electron"]],
  ["!postgres", ["apps/api/test/postgres.ts", "deploy/dev.yaml"]],
]

const m = (name) => `packages/i18n/src/messages/*/${name}.json`
export const keys = [
  ["!users", m("errors"), ["EMAIL_NOT_VERIFIED", "USER_ALREADY_EXISTS*", "SIGNUP_DISABLED"]],
  ["!users", m("settings"), ["groups.users", "fields.users"]],
  ["!users", m("permissions"), ["resources.user"]],
  ["!users", m("dashboard"), ["stats.users"]],
  ["!users", m("workbench"), ["today.newUsers", "news.kinds.userJoined"]],
  ["!users", m("home"), ["more.workspace", "start"]],
  ["!users", m("features"), ["areas.users"]],
  ["!users", m("site"), ["workspace", "signIn", "signUp"]],
  ["!web", m("settings"), ["groups.seo", "groups.legal", "fields.seo", "fields.legal", "fields.site.icp", "hints.seo", "hints.legal"]],
  ["!posts", m("errors"), ["POST_*"]],
  ["!posts", m("settings"), ["groups.posts", "fields.posts"]],
  ["!posts", m("permissions"), ["resources.post"]],
  ["!(posts || releases)", m("permissions"), ["actions.publish"]],
  ["!posts", m("dashboard"), ["stats.posts"]],
  ["!posts", m("workbench"), ["today.publishedPosts", "news.kinds.postPublished"]],
  ["!posts", m("home"), ["panels.publish", "latest", "allPosts"]],
  ["!posts", m("features"), ["areas.content"]],
  ["!(posts && ai)", m("posts"), ["summarize"]],
  ["!ai", "apps/api/package.json", ["scripts.ai:eval", "scripts.ai:doctor"]],
  ["!ai", m("errors"), ["AI_*"]],
  ["!ai", m("permissions"), ["resources.ai", "actions.run"]],
  ["!ai", m("home"), ["panels.ai"]],
  ["!ai", m("features"), ["areas.ai"]],
  ["!releases", m("errors"), ["RELEASE_*"]],
  ["!releases", m("permissions"), ["resources.release"]],
  ["!releases", m("features"), ["areas.desktop"]],
  ["!releases", m("workbench"), ["news.kinds.releasePublished"]],
  ["!login", m("errors"), ["DESKTOP_*"]],
  ["!login", m("desktop"), ["account", "signIn", "signInHint", "waiting", "signInFailed"]],
  ["!updates", m("desktop"), ["about", "version", "checkUpdate", "upToDate", "available", "install", "installing", "updateFailed", "mustUpdate", "getInstaller", "unsupported"]],
  ["!web", m("desktop"), ["getInstaller"]],
  ["!docs-embedded", m("home"), ["readDocs"]],
  ["!backend", m("errors"), ["UNAUTHORIZED", "FORBIDDEN", "TOO_MANY_REQUESTS", "INVALID_*", "ACCOUNT_*", "SESSION_*", "PASSWORD_*", "ADDRESS_*", "CANNOT_*", "EMAIL_*", "LAST_*", "PERMISSION_*", "ROLE_*", "FILE_*", "EVENT_*", "MAIL_*", "SETTING_*", "SETUP_*", "TODO_*"]],
  ["!desktop || !backend", "packages/config/package.json", [["exports", "./desktop.json"]]],
  ["!web", "packages/config/desktop.json", ["webUrl"]],
  ["!tauri", "packages/config/desktop.json", ["tauriPublicKey"]],
  ["!electron", "packages/config/desktop.json", ["sparklePublicKey"]],
  ["!login", "apps/desktop/src-tauri/tauri.conf.json", ["plugins.deep-link"]],
  ["!login", "apps/desktop/src-tauri/capabilities/default.json", ["permissions.1"]],
  ["!updates", "apps/desktop/src-tauri/tauri.conf.json", ["plugins.updater"]],
  ["!backend", ".oxlintrc.json", ["overrides"]],
  ["!backend", ".oxlintrc.json", ["rules.no-restricted-imports"]],
  ["backend && !ai", ".oxlintrc.json", ["overrides.0", "rules.no-restricted-imports"]],
]
export const scripts = [
  ["!backend", ["dev", "build", "new:module", "cli", "db:generate"]],
  ["!ai", ["ai:sync", "ai:eval", "ai:doctor"]],
  ["!desktop", ["dev:desktop", "desktop:build"]],
  ["!updates", ["desktop:keys", "desktop:release"]],
]
