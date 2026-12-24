import { beforeAll, expect, test } from "vitest"
import { admin, browser, password, prepare, signIn } from "../../../test/helpers.ts"

beforeAll(prepare)

test("sign-up and sign-in are separate from staff sessions, and disabling takes effect at once", async () => {
  const user = browser()
  const email = "user@example.com"
  expect((await user.post("/api/auth/app/sign-up/email", { name: "User", email, password })).status).toBe(200)
  expect((await user.api.app.users.me()).email).toBe(email)
  await expect(user.api.admin.system.me()).rejects.toMatchObject({ code: "UNAUTHORIZED" })

  const { api } = await signIn(admin.email)
  await expect(api.app.users.me()).rejects.toMatchObject({ code: "UNAUTHORIZED" })
  const row = (await api.admin.users.list({ q: "user@" })).items[0]!
  await api.admin.users.setDisabled({ id: row.id, disabled: true })
  await expect(user.api.app.users.me()).rejects.toMatchObject({ code: "UNAUTHORIZED" })
  expect((await browser().post("/api/auth/app/sign-in/email", { email, password })).status).toBe(403)
})

test("sign-up can be turned off", async () => {
  const { api } = await signIn(admin.email)
  await api.admin.settings.update({ values: { "users.allowSignup": false } })
  expect(
    (await browser().post("/api/auth/app/sign-up/email", { name: "No", email: "no@example.com", password }))
      .status,
  ).toBe(403)
  await api.admin.settings.update({ values: { "users.allowSignup": true } })
})

test("website users upload only what is meant for them, and see only their own private files", async () => {
  const join = async (email: string) => {
    const b = browser()
    await b.post("/api/auth/app/sign-up/email", { name: "U", email, password })
    return b
  }
  const upload = (b: ReturnType<typeof browser>, purpose: string) => {
    const body = "%PDF-1.7 test"
    return b.request(`/api/app/files?name=a.pdf&purpose=${purpose}&public=1`, {
      method: "POST",
      body,
      headers: { "content-type": "application/pdf", "content-length": String(body.length) },
    })
  }
  const owner = await join("owner@example.com")
  expect((await upload(browser(), "attachment")).status).toBe(401)
  expect((await upload(owner, "file")).status).toBe(403)
  expect((await upload(owner, "avatar")).status).toBe(415)
  const { url } = (await (await upload(owner, "attachment")).json()) as { url: string }
  expect((await owner.request(url)).status).toBe(200)
  expect((await (await join("other@example.com")).request(url)).status).toBe(401)
  expect((await (await signIn(admin.email)).request(url)).status).toBe(200)
})
