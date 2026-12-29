import { beforeAll, expect, test } from "vitest"
import { admin, prepare, signIn, staffWith } from "../../../test/helpers.ts"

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

test("recent actions are only the caller's own", async () => {
  const root = await signIn(admin.email)
  await root.api.admin.roles.create({ name: `Role ${crypto.randomUUID()}`, permissions: [] })
  expect((await root.api.admin.workbench.overview()).recent[0]!.action).toBe("roles.create")
  const { recent, roles } = await (await staffWith([])).api.admin.workbench.overview()
  expect(recent).toEqual([])
  expect(roles).toHaveLength(1)
})
