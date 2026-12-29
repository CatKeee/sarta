import { beforeAll, expect, test, vi } from "vitest"
import { admin, browser, prepare, signIn, staffWith } from "../../../test/helpers.ts"
import { startJobs, stopJobs } from "../../core/jobs.ts"

beforeAll(prepare)
const input = (slug: string) => ({ slug, title: `Title ${slug}`, locale: "en", content: "hello" })

test("create, read, update, delete; visible to guests once published", async () => {
  const { api } = await signIn(admin.email)
  const post = await api.admin.posts.create(input("first"))
  expect(post.createdAt).toBeInstanceOf(Date)
  const guest = browser().api
  await expect(guest.public.posts.bySlug({ slug: "first", locale: "en" })).rejects.toMatchObject({
    code: "NOT_FOUND",
  })
  await api.admin.posts.publish({ id: post.id })
  expect((await guest.public.posts.bySlug({ slug: "first", locale: "en" })).title).toBe("Title first")
  expect((await api.admin.posts.list({ q: "FIRST" })).total).toBe(1)
  expect((await api.admin.posts.list({ q: "%" })).total).toBe(0)
  await api.admin.posts.remove({ id: post.id })
  expect((await guest.public.posts.list({ locale: "en" })).items.some((p) => p.id === post.id)).toBe(false)
})

test("a duplicate slug returns a typed error", async () => {
  const { api } = await signIn(admin.email)
  await api.admin.posts.create(input("dup"))
  await expect(api.admin.posts.create(input("dup"))).rejects.toMatchObject({
    code: "POST_SLUG_TAKEN",
    status: 409,
    data: { slug: "dup" },
  })
  await expect(api.admin.posts.create({ ...input("dup"), locale: "zh-CN" })).resolves.toBeTruthy()
})

test("categories come from the posts that use them", async () => {
  const { api } = await signIn(admin.email)
  const guest = browser().api.public.posts
  const news = await api.admin.posts.create({ ...input("news-1"), category: " News " })
  await api.admin.posts.create({ ...input("guide-1"), category: "Guides" })
  await api.admin.posts.publish({ id: news.id })
  // Editors get suggestions from drafts too; visitors only see what they can read
  expect((await api.admin.posts.categories({ locale: "en" })).map((c) => c.name)).toEqual(["Guides", "News"])
  expect(await guest.categories({ locale: "en" })).toEqual([{ name: "News", count: 1 }])
  expect(await guest.categories({ locale: "zh-CN" })).toEqual([])
  expect((await guest.list({ locale: "en", category: "News" })).items.map((p) => p.slug)).toEqual(["news-1"])
  expect((await guest.list({ locale: "en", category: "Guides" })).total).toBe(0)
  expect((await api.admin.posts.list({ category: "News" })).items.map((p) => p.id)).toEqual([news.id])
  expect((await api.admin.posts.list({ category: "News", locale: "zh-CN" })).total).toBe(0)
  expect((await api.admin.posts.list({ category: "News", to: new Date(0) })).total).toBe(0)
})

test("scheduled posts go live on time", async () => {
  const { api } = await signIn(admin.email)
  const post = await api.admin.posts.create(input("later"))
  expect((await api.admin.posts.publish({ id: post.id, at: new Date(Date.now() + 500) })).status).toBe(
    "scheduled",
  )
  startJobs()
  await vi.waitFor(
    async () => expect((await api.admin.posts.get({ id: post.id })).status).toBe("published"),
    { timeout: 8000, interval: 200 },
  )
  await stopJobs()
}, 10_000)

test("view-only staff can't publish", async () => {
  const { api } = await staffWith(["post:read"])
  await expect(api.admin.posts.list({})).resolves.toBeTruthy()
  await expect(api.admin.posts.create(input("nope"))).rejects.toMatchObject({ code: "FORBIDDEN" })
})

test("files used in a post are protected", async () => {
  const { api, request } = await signIn(admin.email)
  const body = "%PDF-1.7"
  const file = (await (
    await request("/api/admin/files?name=a.pdf&public=1", {
      method: "POST",
      body,
      headers: { "content-type": "application/pdf", "content-length": String(body.length) },
    })
  ).json()) as { id: string; url: string }
  const post = await api.admin.posts.create({ ...input("uses-file"), content: `[a](${file.url})` })
  await expect(api.admin.files.remove({ id: file.id })).rejects.toMatchObject({ code: "FILE_IN_USE" })
  await api.admin.posts.remove({ id: post.id })
  await api.admin.files.remove({ id: file.id })
})
