---
name: handoff-check
description: Review your changes before handing them over. Use when a feature is finished and about to be shown to the user.
---

Look at `git diff` and new files, go through each point, and fix problems right away:

1. **Permissions and ownership**: who can call each new procedure? With another user's ID, can someone read or change data that isn't theirs?
2. **Input**: does the contract limit length, range and format? How are user-supplied URLs, file names and rich text handled?
3. **Concurrency and repeats**: is the result right after a double click, a job retry, or two people editing at once? Is uniqueness guaranteed by a unique index?
4. **Data**: could the migration SQL lose data or lock a large table?
5. **UI**: light and dark, 375px wide, empty, loading, error, no permission.
6. **Leftovers**: unused code, debug output, duplicate components, outdated comments and docs.

Finally run `pnpm verify` and report honestly, including what you haven't verified.
