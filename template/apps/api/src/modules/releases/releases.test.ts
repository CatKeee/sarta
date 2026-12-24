import { beforeAll, expect, test } from "vitest"
import { admin, browser, prepare, signIn } from "../../../test/helpers.ts"
import { inRollout } from "./releases.service.ts"

beforeAll(prepare)

test("feeds work after publishing, fall back after withdrawal, and enforce the minimum version", async () => {
  const root = await signIn(admin.email)
  const { api } = root
  const upload = async (name: string) =>
    (
      (await (
        await root.request(`/api/admin/files?name=${name}`, {
          method: "POST",
          body: name,
          headers: { "content-type": "application/octet-stream", "content-length": String(name.length) },
        })
      ).json()) as { id: string }
    ).id
  const make = async (version: string, minVersion = "") => {
    const { id } = await api.admin.releases.create({ version, channel: "stable", minVersion })
    await expect(api.admin.releases.publish({ id })).rejects.toMatchObject({ code: "RELEASE_EMPTY" })
    const base = { id, platform: "macos", arch: "arm64" } as const
    await expect(
      api.admin.releases.addArtifact({ ...base, kind: "tauri", fileId: await upload("x") }),
    ).rejects.toMatchObject({ code: "RELEASE_SIGNATURE_REQUIRED" })
    await api.admin.releases.addArtifact({
      ...base,
      kind: "tauri",
      fileId: await upload(`app-${version}.tar.gz`),
      signature: "sig",
    })
    await api.admin.releases.addArtifact({
      ...base,
      kind: "sparkle",
      fileId: await upload(`app-${version}.zip`),
      signature: "ed<",
      build: "7",
    })
    await api.admin.releases.addArtifact({
      id,
      platform: "windows",
      arch: "x64",
      kind: "squirrel",
      fileId: await upload(`app-${version}-full.nupkg`),
    })
    await api.admin.releases.publish({ id })
    return id
  }
  await make("1.9.0")
  const newer = await make("1.10.0", "1.5.0")

  const guest = browser()
  const tauri = async () =>
    (await guest.request("/api/updates/stable/darwin/aarch64/latest.json")).json() as Promise<{
      version: string
      url: string
      signature: string
    }>
  const feed = await tauri()
  expect(feed).toMatchObject({ version: "1.10.0", signature: "sig" })
  expect(await (await guest.request(new URL(feed.url).pathname)).text()).toBe("app-1.10.0.tar.gz")
  expect(await (await guest.request("/api/updates/stable/macos/arm64/appcast.xml")).text()).toContain(
    'sparkle:edSignature="ed&#60;"',
  )
  expect(await (await guest.request("/api/updates/stable/windows/x64/RELEASES")).text()).toMatch(
    /^[0-9A-F]{40} app-1\.10\.0-full\.nupkg \d+\r\n$/,
  )
  expect((await guest.request("/api/updates/stable/linux/x64/latest.json")).status).toBe(204)
  expect(await guest.api.public.releases.check({ version: "1.4.0" })).toEqual({
    latest: "1.10.0",
    mustUpdate: true,
  })
  expect((await guest.api.public.releases.check({ version: "1.9.0" })).mustUpdate).toBe(false)

  await api.admin.releases.withdraw({ id: newer })
  expect((await tauri()).version).toBe("1.9.0")
})

test("CI uploads need the right token and share one draft per version", async () => {
  const send = (token: string, name: string, query = "") =>
    browser().request(
      `/api/releases/upload?version=3.0.0&channel=beta&platform=windows&arch=x64&kind=installer&name=${name}${query}`,
      { method: "POST", body: "bin", headers: { authorization: `Bearer ${token}`, "content-length": "3" } },
    )
  expect((await send("wrong", "a.exe")).status).toBe(401)
  const ids = [
    await send(process.env.RELEASE_TOKEN!, "a.exe"),
    await send(process.env.RELEASE_TOKEN!, "b.exe"),
  ].map((r) => r.json() as Promise<{ releaseId: string }>)
  expect((await ids[0]!).releaseId).toBe((await ids[1]!).releaseId)
})

test("staged rollout is stable and roughly proportional", () => {
  const release = { id: "r1", rollout: 30 }
  const hits = Array.from({ length: 2000 }, (_, i) => inRollout(release, `c${i}`)).filter(Boolean).length
  expect(hits).toBeGreaterThan(500)
  expect(hits).toBeLessThan(700)
  expect(inRollout(release, "c1")).toBe(inRollout(release, "c1"))
  expect(inRollout(release, undefined)).toBe(false)
})
