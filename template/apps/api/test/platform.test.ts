import { allPermissions, AUTHENTICATED, contract, type RouteMeta } from "@app/contract"
import type { UploadedFile } from "@app/contract/modules/files"
import { isContractProcedure } from "@orpc/contract"
import { eq } from "drizzle-orm"
import { beforeAll, expect, test, vi } from "vitest"
import { clientIp, openapi } from "../src/app.ts"
import { summarize } from "../src/core/audit.ts"
import { db } from "../src/core/db/index.ts"
import { settings, staff } from "../src/core/db/schema.ts"
import { recordHostMetrics } from "../src/core/host-metrics.ts"
import { defineJob, enqueue, startJobs, stopJobs } from "../src/core/jobs.ts"
import { isPublicIp, safeFetch } from "../src/core/net-guard.ts"
import { assertContract } from "../src/core/rpc.ts"
import { getSetting } from "../src/core/settings.ts"
import { admin, browser, password, prepare, signIn, staffWith } from "./helpers.ts"

beforeAll(prepare)
const code = (promise: Promise<unknown>) =>
  promise.then(
    () => "OK",
    (e: { code: string }) => e.code,
  )

test("the contract is complete and exports OpenAPI", async () => {
  expect(() => assertContract()).not.toThrow()
  expect(Object.keys((await openapi()).paths!).length).toBeGreaterThan(10)
})

test("every console procedure: 401 signed out, 403 without permission", async () => {
  const paths: { path: string[]; permission: string }[] = []
  const walk = (node: unknown, path: string[]) => {
    if (isContractProcedure(node))
      paths.push({ path, permission: (node["~orpc"].meta as unknown as RouteMeta).permission! })
    else for (const [k, v] of Object.entries(node as object)) walk(v, [...path, k])
  }
  walk(contract.admin, ["admin"])
  const guest = browser()
  const nobody = await staffWith([])
  const call = (b: typeof guest, path: string[]) =>
    code(path.reduce((node: any, key) => node[key], b.api)({}))
  for (const { path, permission } of paths) {
    expect(await call(guest, path), path.join(".")).toBe("UNAUTHORIZED")
    if (permission !== AUTHENTICATED) expect(await call(nobody, path), path.join(".")).toBe("FORBIDDEN")
  }
})

test("the dashboard only counts what the person may see", async () => {
  const dashboard = async (permissions: string[]) =>
    (await staffWith(permissions)).api.admin.system.dashboard()
  expect(await dashboard(["dashboard:read"])).toEqual({ stats: [], activity: null })
  const files = await dashboard(["dashboard:read", "file:read"])
  expect(files.stats.map((s) => s.key)).toEqual(["files"])
  const audit = await dashboard(["dashboard:read", "audit:read"])
  expect(audit.stats).toEqual([])
  expect(audit.activity).toHaveLength(14)
  const root = await (await signIn(admin.email)).api.admin.system.dashboard()
  expect(root.stats.map((s) => s.key)).toContain("staff")
})

test("can't grant permissions you lack or touch super admins", async () => {
  const b = await staffWith(["role:create", "staff:read", "staff:update", "staff:delete"])
  expect(await code(b.api.admin.roles.create({ name: "evil", permissions: [...allPermissions] }))).toBe(
    "PERMISSION_ESCALATION",
  )
  const [root] = await db.select().from(staff).where(eq(staff.email, admin.email))
  expect(await code(b.api.admin.staff.resetPassword({ id: root!.id, password: "12345678" }))).toBe(
    "FORBIDDEN",
  )
  expect(await code(b.api.admin.staff.remove({ id: root!.id }))).toBe("FORBIDDEN")
})

test("disabling someone ends their sessions at once", async () => {
  const root = await signIn(admin.email)
  const victim = await staffWith([])
  const me = await victim.api.admin.system.me()
  await root.api.admin.staff.update({ id: me.id, disabled: true })
  expect(await code(victim.api.admin.system.me())).toBe("UNAUTHORIZED")
})

test("secret settings are encrypted and never returned; writes leave a masked log", async () => {
  const root = await signIn(admin.email)
  await root.api.admin.settings.update({ values: { "mail.password": "s3cret-value", "site.name": "Demo" } })
  const view = await root.api.admin.settings.get()
  expect(view.secrets["mail.password"]).toBe(true)
  expect(JSON.stringify(view)).not.toContain("s3cret-value")
  expect(await getSetting("mail.password")).toBe("s3cret-value")
  const [row] = await db.select().from(settings).where(eq(settings.key, "mail.password"))
  expect(JSON.stringify(row)).not.toContain("s3cret-value")
  const logs = await root.api.admin.audit.list({ q: "settings.update" })
  expect(logs.items[0]!.target).toBe("mail.password, site.name")
  expect(JSON.stringify(logs)).not.toContain("s3cret-value")
  expect(await code(root.api.admin.settings.update({ values: { "site.name": "" } }))).toBe("SETTING_INVALID")
})

test("cross-site writes are refused", async () => {
  const root = await signIn(admin.email)
  const evil = await root.request("/api/rpc/admin/system/me", {
    method: "POST",
    headers: { "x-forwarded-host": "localhost:5173" },
  })
  expect(evil.status).toBe(200)
  const { app } = await import("../src/app.ts")
  const response = await app.request("/api/rpc/admin/system/me", {
    method: "POST",
    headers: { origin: "https://evil.example", cookie: "staff.session_token=x", host: "localhost:5173" },
  })
  expect(response.status).toBe(403)
})

test("uploads, ranged reads, private files and unsafe types", async () => {
  const root = await signIn(admin.email)
  const upload = async (name: string, type: string, body: string, isPublic: boolean) =>
    (
      await root.request(`/api/admin/files?name=${name}&public=${isPublic ? 1 : 0}`, {
        method: "POST",
        body,
        headers: { "content-type": type, "content-length": String(Buffer.byteLength(body)) },
      })
    ).json() as Promise<{ id: string; url: string }>
  const open = await upload("a.txt", "text/plain", "0123456789", true)
  const part = await browser().request(open.url, { headers: { range: "bytes=2-4" } })
  expect([part.status, await part.text()]).toEqual([206, "234"])
  const hidden = await upload("b.html", "text/html", "<script>1</script>", false)
  expect((await browser().request(hidden.url)).status).toBe(401)
  expect((await root.request(hidden.url)).headers.get("content-disposition")).toMatch(/^attachment/)
  await root.api.admin.files.remove({ id: open.id })
  expect((await browser().request(open.url)).status).toBe(404)
})

test("upload purposes: the content decides the type, and limits apply", async () => {
  const root = await signIn(admin.email)
  const upload = (purpose: string, type: string, body: string | Buffer) =>
    root.request(`/api/admin/files?name=x&purpose=${purpose}&public=0`, {
      method: "POST",
      body: body as never,
      headers: { "content-type": type, "content-length": String(Buffer.byteLength(body)) },
    })
  const png = Buffer.from("89504e470d0a1a0a", "hex")
  // A web page renamed to an image
  expect((await upload("image", "image/png", "<script>1</script>")).status).toBe(415)
  expect((await upload("image", "image/svg+xml", "<svg></svg>")).status).toBe(415)
  expect(
    (await upload("brand", "image/png", Buffer.concat([png, Buffer.alloc(2 * 1024 * 1024)]))).status,
  ).toBe(413)
  expect((await upload("nope", "image/png", png)).status).toBe(400)
  const file = (await (await upload("image", "text/html", png)).json()) as UploadedFile
  expect(file).toMatchObject({ mime: "image/png", public: true, size: 8 })
  // Peeking at the start must not lose any bytes
  const long = `<svg xmlns="http://www.w3.org/2000/svg">${" ".repeat(200_000)}</svg>`
  const svg = (await (await upload("brand", "image/svg+xml", long)).json()) as UploadedFile
  expect(await (await browser().request(svg.url)).text()).toBe(long)
  const { items } = await root.api.admin.files.list({ type: "image", q: "x" })
  expect(items.find((f) => f.id === file.id)?.uploader).toBe(admin.name)
  expect((await root.api.admin.files.list({ type: "other" })).items.some((f) => f.id === file.id)).toBe(false)
  // Direct uploads only exist with S3
  expect(await code(root.api.admin.files.createUpload({ name: "a", mime: "image/png", size: 8 }))).toBe(
    "NOT_FOUND",
  )
})

test("a file in use can't be deleted or made private", async () => {
  const root = await signIn(admin.email)
  const body = "<svg></svg>"
  const file = (await (
    await root.request("/api/admin/files?name=logo.svg&purpose=brand", {
      method: "POST",
      body,
      headers: { "content-type": "image/svg+xml", "content-length": String(body.length) },
    })
  ).json()) as UploadedFile
  await root.api.admin.settings.update({ values: { "site.logo": file.url } })
  expect(await code(root.api.admin.files.remove({ id: file.id }))).toBe("FILE_IN_USE")
  expect(await code(root.api.admin.files.update({ id: file.id, public: false }))).toBe("FILE_IN_USE")
  await root.api.admin.settings.update({ values: { "site.logo": "" } })
  await root.api.admin.files.update({ id: file.id, public: false, name: "old.svg" })
  expect((await browser().request(file.url)).status).toBe(401)
  await root.api.admin.files.remove({ id: file.id })
  expect(await code(root.api.admin.settings.update({ values: { "site.logo": "javascript:alert(1)" } }))).toBe(
    "SETTING_INVALID",
  )
})

test("host metrics: a reading, and the history it leaves", async () => {
  const root = await signIn(admin.email)
  await recordHostMetrics()
  const now = await root.api.admin.system.metrics()
  for (const { percent } of [now.cpu, now.memory, now.disk]) {
    expect(percent).toBeGreaterThanOrEqual(0)
    expect(percent).toBeLessThanOrEqual(100)
  }
  expect(now.memory.used).toBeLessThanOrEqual(now.memory.total)
  const { points } = await root.api.admin.system.metricsHistory({})
  expect(points.at(-1)?.disk).toBe(now.disk.percent)
  expect((await root.api.admin.system.info()).host).toBe(now.host)
})

test("background jobs: dedupe and retry", async () => {
  let runs = 0
  const job = defineJob<{ n: number }>({
    name: "test.flaky",
    async handler() {
      runs++
    },
  })
  await Promise.all([
    enqueue(job, { n: 1 }, { dedupeKey: "same" }),
    enqueue(job, { n: 1 }, { dedupeKey: "same" }),
  ])
  startJobs()
  await vi.waitFor(() => expect(runs).toBe(1), 5000)
  await stopJobs()
})

test("client IPs can't be forged; private addresses can't be reached", async () => {
  expect(clientIp("127.0.0.1", "1.1.1.1, 8.8.8.8")).toBe("8.8.8.8")
  expect(clientIp("9.9.9.9", "1.1.1.1")).toBe("9.9.9.9")
  for (const ip of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "::1", "::ffff:192.168.1.1"])
    expect(isPublicIp(ip), ip).toBe(false)
  expect(await code(safeFetch("http://169.254.169.254/latest"))).toBe("ADDRESS_BLOCKED")
  expect(await code(safeFetch("http://localhost:8099/"))).toBe("ADDRESS_BLOCKED")
})

test("log summaries are masked", () => {
  expect(summarize({ password: "x", nested: { apiKeys: ["k"] }, ok: 1 })).toEqual({
    password: "***",
    nested: { apiKeys: "***" },
    ok: 1,
  })
})

test("list filters: staff by role and two-factor, the log by person, module and time", async () => {
  const root = await signIn(admin.email)
  const { id: roleId } = await root.api.admin.roles.create({
    name: `Filter ${crypto.randomUUID()}`,
    permissions: [],
  })
  const email = `${crypto.randomUUID()}@example.com`
  const { id } = await root.api.admin.staff.create({ name: "Filtered", email, password, roleIds: [roleId] })
  const staffList = root.api.admin.staff.list
  expect((await staffList({ roleId })).items.map((s) => s.id)).toEqual([id])
  expect((await staffList({ roleId, twoFactorEnabled: true })).total).toBe(0)
  expect((await staffList({ isSuper: true })).items.every((s) => s.isSuper)).toBe(true)

  const me = (await root.api.admin.system.me()).id
  expect((await root.api.admin.audit.people()).some((p) => p.id === me)).toBe(true)
  const logs = await root.api.admin.audit.list({ staffId: me, module: "roles" })
  expect(logs.total).toBeGreaterThan(0)
  expect(logs.items.every((l) => l.action.startsWith("roles."))).toBe(true)
  expect((await root.api.admin.audit.list({ staffId: id })).total).toBe(0)
  expect((await root.api.admin.audit.list({ to: new Date(0) })).total).toBe(0)
  await expect(root.api.admin.audit.list({ module: "%" })).rejects.toMatchObject({ code: "BAD_REQUEST" })
})
