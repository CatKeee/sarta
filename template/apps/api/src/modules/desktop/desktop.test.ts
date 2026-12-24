import { createHash, randomBytes } from "node:crypto"
import { beforeAll, expect, test } from "vitest"
import { browser, password, prepare } from "../../../test/helpers.ts"

beforeAll(prepare)

test("a code is exchanged once, needs its verifier, and the token can call the API", async () => {
  const web = browser()
  await web.post("/api/auth/app/sign-up/email", { name: "Desk", email: "desk@example.com", password })
  const verifier = randomBytes(32).toString("base64url")
  const challenge = createHash("sha256").update(verifier).digest("base64url")
  const invalid = { code: "DESKTOP_CODE_INVALID" }

  const stolen = await web.api.app.desktop.authorize({ challenge })
  await expect(
    browser().api.public.desktop.exchange({ code: stolen.code, verifier: "x".repeat(43) }),
  ).rejects.toMatchObject(invalid)

  const { code } = await web.api.app.desktop.authorize({ challenge })
  const { token } = await browser().api.public.desktop.exchange({ code, verifier })
  await expect(browser().api.public.desktop.exchange({ code, verifier })).rejects.toMatchObject(invalid)
  expect((await browser({ authorization: `Bearer ${token}` }).api.app.users.me()).email).toBe(
    "desk@example.com",
  )
})
