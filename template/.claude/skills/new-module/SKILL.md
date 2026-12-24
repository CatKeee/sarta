---
name: new-module
description: Add a business module (table, API, permissions, console page, tests). Use when a new kind of data needs managing.
---

1. Read `docs/agents/module.md`, `docs/agents/database.md` and `docs/agents/console.md`.
2. Settle the fields, status flow, unique constraints and who can do what.
3. Run `pnpm new:module <plural> <singular> [Chinese name]`, then adjust in this order: contract → table → repo → service → API → tests → page → messages.
4. Run `pnpm db:generate --name add-<module>` and check the generated SQL.
5. Start `pnpm dev` and walk through it as a super admin and as someone with limited permissions.
6. `pnpm verify`.
