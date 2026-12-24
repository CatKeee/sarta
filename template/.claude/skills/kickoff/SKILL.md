---
name: kickoff
description: Turn docs/product/brief.md into an actionable development plan. Use when the project was just created or a new batch of features is starting.
---

1. Read `AGENTS.md`, `starter.json` and `docs/product/brief.md`, and look through the existing modules.
2. If the brief has gaps or contradictions, ask every question that **affects data structures, permissions or scope** in one go, each with a suggested answer. Decide other details yourself and write them down.
3. Write `docs/product/plan.md`:
   - Scope of the first version, and what it explicitly leaves out.
   - Roles and permissions.
   - For each module: tables and fields, status flow, API, pages, background jobs, permission codes.
   - Order of work. Every step can be run and checked on its own; start with the smallest loop through the core flow.
   - Risks, and what the user must provide (keys, domains, certificates).
4. Prefer what already exists (see `docs/agents/`) and don't bring in new frameworks. If something not chosen at creation is needed, point it out separately.
5. Ask the user to confirm the plan, and write no business code before that. Then build step by step, pass `pnpm verify` each time, and mark steps as done in the plan.
