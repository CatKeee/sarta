import { beforeAll, expect, test } from "vitest"
import { admin, prepare, signIn, staffWith } from "../../../test/helpers.ts"
import { db } from "../../core/db/index.ts"
import { jobs } from "../../core/db/schema.ts"
import { todayStats } from "../../core/workbench.ts"

const DAY = 86_400_000

beforeAll(prepare)

test("anyone signed in keeps their own to-dos, without any permission", async () => {
  const { api } = await staffWith([])
  const first = await api.admin.workbench.addTodo({ title: "  Call the printer  " })
  expect(first).toMatchObject({ title: "Call the printer", done: false })
  await api.admin.workbench.addTodo({ title: "Second" })
  await api.admin.workbench.updateTodo({ id: first.id, done: true })
  // Finished ones go last
  expect((await api.admin.workbench.todos()).map((t) => t.title)).toEqual(["Second", "Call the printer"])
  await api.admin.workbench.clearDone()
  expect((await api.admin.workbench.todos()).map((t) => t.title)).toEqual(["Second"])
  await expect(api.admin.workbench.addTodo({ title: "   " })).rejects.toMatchObject({ code: "BAD_REQUEST" })
})

test("nobody can see or change someone else's to-dos, not even a super admin", async () => {
  const owner = await staffWith([])
  const root = await signIn(admin.email)
  const { id } = await owner.api.admin.workbench.addTodo({ title: "Private plan" })
  expect((await root.api.admin.workbench.todos()).some((t) => t.id === id)).toBe(false)
  const notFound = { code: "NOT_FOUND" }
  await expect(root.api.admin.workbench.updateTodo({ id, done: true })).rejects.toMatchObject(notFound)
  await expect(root.api.admin.workbench.removeTodo({ id })).rejects.toMatchObject(notFound)
  await root.api.admin.workbench.clearDone()
  expect(await owner.api.admin.workbench.todos()).toHaveLength(1)
  // The audit log would otherwise show the text to everyone with audit:read
  expect((await root.api.admin.audit.list({ q: "workbench" })).total).toBe(0)
})

test("the schedule is private too, and lists only the period asked for", async () => {
  const owner = await staffWith([])
  const root = await signIn(admin.email)
  const event = await owner.api.admin.workbench.addEvent({
    title: "Interview",
    startsAt: new Date("2026-05-10T09:30:00Z"),
  })
  await owner.api.admin.workbench.addEvent({ title: "Later", startsAt: new Date("2026-06-01T00:00:00Z") })
  const may = { from: new Date("2026-05-01T00:00:00Z"), to: new Date("2026-05-31T23:59:59Z") }
  expect((await owner.api.admin.workbench.events(may)).map((e) => e.title)).toEqual(["Interview"])
  expect(await root.api.admin.workbench.events(may)).toEqual([])
  await expect(root.api.admin.workbench.removeEvent({ id: event.id })).rejects.toMatchObject({
    code: "NOT_FOUND",
  })
  await owner.api.admin.workbench.updateEvent({ ...event, title: "Second interview" })
  await owner.api.admin.workbench.removeEvent({ id: event.id })
  expect(await owner.api.admin.workbench.events(may)).toEqual([])
})

test("shortcuts are kept per person", async () => {
  const { api } = await staffWith([])
  expect(await api.admin.workbench.shortcuts()).toBeNull()
  await api.admin.workbench.setShortcuts({ paths: ["/files", "/files", "/posts"] })
  await api.admin.workbench.setShortcuts({ paths: ["/posts"] })
  expect(await api.admin.workbench.shortcuts()).toEqual(["/posts"])
  expect(await (await staffWith([])).api.admin.workbench.shortcuts()).toBeNull()
})

test("today's figures and news only cover what the person may read", async () => {
  const now = Date.now()
  await db.insert(jobs).values([
    { name: "test.today", payload: {}, status: "failed", finishedAt: new Date(now - 60_000) },
    { name: "test.yesterday", payload: {}, status: "failed", finishedAt: new Date(now - DAY - 60_000) },
    { name: "test.old", payload: {}, status: "failed", finishedAt: new Date(now - 9 * DAY) },
  ])
  const since = new Date(now - 3_600_000)
  const nobody = await staffWith([])
  expect(await nobody.api.admin.workbench.today({ since })).toEqual([])
  expect(await nobody.api.admin.workbench.news()).toEqual([])

  const { api } = await staffWith(["job:read"])
  expect(await api.admin.workbench.today({ since })).toEqual([{ key: "failedJobs", value: 1, previous: 1 }])
  expect((await api.admin.workbench.news()).map((n) => n.title)).toEqual(["test.today", "test.yesterday"])
  // A start far in the past doesn't turn "today" into a total
  expect((await api.admin.workbench.today({ since: new Date(0) }))[0]!.value).toBe(1)
})

test("a super admin gets everything the modules offer", async () => {
  const { api } = await signIn(admin.email)
  const figures = await api.admin.workbench.today({ since: new Date(Date.now() - 3_600_000) })
  expect(figures.map((f) => f.key).toSorted()).toEqual(todayStats.map((s) => s.key).toSorted())
  const news = await api.admin.workbench.news()
  expect(news.length).toBeGreaterThan(0)
  expect(news.map((n) => +n.at)).toEqual(news.map((n) => +n.at).toSorted((a, b) => b - a))
})
