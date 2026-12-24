# Platform features

## Settings

Declare a setting once in the contract and its form appears on the Settings page:

```ts
export const settings = defineSettings({
  "shop.currency": { group: "shop", schema: z.string().min(1), default: "USD", public: true, input: "text" },
  "shop.payKey": { group: "shop", schema: z.string(), default: "", secret: true, input: "password" },
})
```

- The backend reads it with `await getSetting("shop.currency")`. `public: true` can be read without signing in; `secret: true` is stored encrypted, and reads only tell whether it is set. The two can't be combined.
- Messages: `settings.groups.<group>`, `settings.fields.<key>` and, if it needs explaining, `settings.hints.<key>`.
- Images: `input: "image"` with `schema: imageUrl` gives an upload control and stores the address.
- Complex configuration that needs its own page uses `input: "custom"`.
- Only what is needed before startup, such as the database connection and domains, goes in environment variables: declare it in `apps/api/src/core/env.ts` and keep `.env.example` in sync.

## Files

- `uploadPurposes` in `packages/contract/src/modules/files.ts` says what each kind of upload allows: types, size, public or private. Add a purpose there and pass its name to the upload component. Types are checked against the content, not the file name.
- Upload addresses: `POST /api/admin/files?name=&purpose=&public=` with the file as the body.
<!-- #if users -->
  Website users have `POST /api/app/files`, limited to purposes marked `app: true` and 30 files an hour; they can always open their own private files.
<!-- #endif -->
- The backend saves generated files with `saveFile()`. Environment variables decide between local disk and S3. With `S3_DIRECT_UPLOAD=true` browsers send files straight to the bucket (`createUpload`, `PUT`, `completeUpload`); the components switch by themselves. The bucket's CORS rules must allow `PUT` with `content-type` from `ADMIN_URL`.
- Public files can be read by anyone, private ones require signing in to the console.
- When business data refers to a file, protect it from being deleted: with a foreign key to `files.id`, or, if you store its address, with `fileReferences.push(async (url) => …)` in the module's `*.admin.ts`.

## System monitor

`core/host-metrics.ts` reads CPU, memory and disk, and keeps one point a minute for a day in `host_metrics`. In a container, CPU and disk describe the whole server. With several replicas each keeps its own history, and the page shows the one that answers.

## Other

- Email: `sendMail({ to, subject, text, action })`, sent from a background job. Without SMTP, development prints it to the log.
- Rate limits: `rateLimit(key, count, seconds)`. Sign-in already has one; add it to anything that costs money or sends messages.
- Cache: `cache.get / set / del`, only for data you can afford to lose.
- Fetching user-supplied URLs: `safeFetch`, which blocks private addresses.
- Logs: `logger`. Never log keys, tokens or full request bodies.
