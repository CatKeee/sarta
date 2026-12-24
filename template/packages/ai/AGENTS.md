# AI package

For usage see `docs/agents/ai.md` in the repository root. This page only covers maintaining the package.

- Don't import other packages of the project, so the directory can be copied or published on its own.
- AI SDK features marked experimental stay inside this package; their changes must not affect business code.
- Don't validate model IDs or filter unknown parameters. An outdated catalog must never break a call.
- Every protocol's parameter translation has tests that assert the request body actually sent. Tests use a local mock server, never real providers.
- Error messages must never contain keys.
