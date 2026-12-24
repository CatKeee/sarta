# Services in other languages

Only for things Node isn't good at, such as model inference and data processing in Python, or high-concurrency crawling in Go. One directory per service: `services/<name>/`.

- **Only called by `apps/api` over the internal network**, never exposed to browsers. Sign-in, permissions and rate limits are handled in api.
- Calls carry a shared key (an environment variable) that the service checks; without a key it refuses to start.
- Don't read or write the main database directly. api passes in the data and saves the results.
- Call slow work from a background job in api, with a timeout. Endpoints must be safe to call again.
- Include a `Dockerfile`, `README.md`, tests and `/healthz`, and add a service to `compose.yaml` without publishing its port.
- If it needs the main project's API, `/api/openapi.json` in development can generate a client for any language.
