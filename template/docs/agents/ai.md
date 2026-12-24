# AI features

```ts
import { streamText } from "@app/ai"
import { ai } from "../../ai.ts"

streamText({ model: ai.model("smart"), instructions, messages, abortSignal })
ai.model("fast", { reasoning: "low", extra: { new_provider_parameter: 1 } })
await ai.embed({ model: "embedding", values })
await ai.image({ model: "image", prompt })
```

- Business code only uses purpose aliases. Which model an alias points to, its fallbacks and the keys are all set on the AI page in the console and apply immediately.
- Every method and type is in `packages/ai/src/index.ts` and `packages/ai/src/types.ts`: embeddings, rerank, images, speech and video included.
- Save generated images, audio and video with `persistFiles()`; provider links expire.
- Put video and other slow work in a background job, as in `apps/api/src/modules/ai/ai.jobs.ts`.
- User-facing endpoints must be rate-limited and pass `abortSignal`, so billing stops when the user leaves.

## New models, parameters and providers

| Situation | What to do |
|---|---|
| New model | Enter its ID in the console, no code change. The catalog only suggests and never restricts |
| New parameter | Put it in `extra`; it is sent to the provider as is |
| New provider with an existing protocol | Add a custom provider in the console; to make it a preset, edit `packages/ai/src/providers.ts` |
| Entirely new protocol | Edit `packages/ai/src/protocols.ts` and add tests |
| Endpoint not wrapped yet | `ai.raw(provider, path, request)` |

`pnpm ai:doctor` checks every chat alias with a tiny request and warns about models being retired. `pnpm ai:sync` updates the catalog. Upgrade the AI SDK as a group, then run `pnpm --filter @app/ai test`. `packages/ai` must not import other packages of the project.

## Prompts

Each prompt has its own directory: `apps/api/prompts/<name>/prompt.md` and `cases.json`, loaded with `loadPrompt(name, variables)`. Don't write long prompts in code.
<!-- #if posts -->
The example is `apps/api/prompts/post-summary/prompt.md`, used by `apps/api/src/modules/posts/posts.ai.routes.ts`.
<!-- #endif -->

- State the goal, input, output format and what not to do before considering examples. Rules must not contradict each other.
- User content goes in `prompt` or the messages, never into the system prompt. Treat model output as untrusted input: validate structure with zod, and never execute it or render it as raw HTML.
- Before changing a prompt, add the failing example to `cases.json`, then compare before and after with `pnpm ai:eval <name>`. It calls real models and costs money.
