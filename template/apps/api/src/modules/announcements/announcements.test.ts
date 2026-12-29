import { beforeAll, expect, test } from "vitest"
import { admin, prepare, signIn, staffWith } from "../../../test/helpers.ts"

beforeAll(prepare)

test("everyone sees announcements, and reading one only counts for that person", async () => {
  const root = await signIn(admin.email)
  const first = await root.api.admin.announcements.create({ title: "Office closed", pinned: true })
  const second = await root.api.admin.announcements.create({ title: "New printer", content: "Second floor" })
  expect(first.author).toBe(admin.name)

  const a = await staffWith([])
  const b = await staffWith([])
  await a.api.admin.announcements.markRead({ id: second.id })
  await a.api.admin.announcements.markRead({ id: second.id })
  const mine = await a.api.admin.announcements.latest()
  // Pinned ones stay on top
  expect(mine.map((r) => [r.title, r.read])).toEqual([
    ["Office closed", false],
    ["New printer", true],
  ])
  expect((await b.api.admin.announcements.latest()).every((r) => !r.read)).toBe(true)
  await expect(a.api.admin.announcements.markRead({ id: "nope" })).rejects.toMatchObject({
    code: "NOT_FOUND",
  })
})

test("only people with the permission manage them", async () => {
  const root = await signIn(admin.email)
  const row = await root.api.admin.announcements.create({ title: "Draft" })
  const { api } = await staffWith(["announcement:read"])
  expect((await api.admin.announcements.list({ q: "draft", pinned: false })).total).toBe(1)
  await expect(api.admin.announcements.create({ title: "x" })).rejects.toMatchObject({ code: "FORBIDDEN" })
  await expect((await staffWith([])).api.admin.announcements.list({})).rejects.toMatchObject({
    code: "FORBIDDEN",
  })
  await root.api.admin.announcements.update({ id: row.id, title: "Final" })
  await root.api.admin.announcements.remove({ id: row.id })
  expect((await api.admin.announcements.list({ q: "final" })).total).toBe(0)
})
