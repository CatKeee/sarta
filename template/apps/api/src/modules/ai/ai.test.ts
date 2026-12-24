import { beforeAll, expect, test } from "vitest"
import { aiSettings } from "../../ai.ts"
import { admin, prepare, signIn } from "../../../test/helpers.ts"

beforeAll(prepare)

test("keys are only returned masked, survive an unchanged save, and must be re-entered for a new address", async () => {
  const { api } = await signIn(admin.email)
  const provider = {
    id: "mine",
    preset: "custom",
    protocol: "openai-compatible",
    baseURL: "https://api.example.com/v1",
    apiKeys: ["sk-1234567890abcdef"],
    enabled: true,
  }
  const aliases = [{ alias: "smart", model: "mine/some-model", fallbacks: [] }]
  await api.admin.ai.updateConfig({ providers: [provider], aliases })

  const view = await api.admin.ai.getConfig()
  expect(JSON.stringify(view)).not.toContain("1234567890")
  await api.admin.ai.updateConfig(view.config)
  expect((await aiSettings()).providers.find((p) => p.id === "mine")!.apiKeys).toEqual(provider.apiKeys)

  const moved = { ...view.config.providers[0]!, baseURL: "https://evil.example/v1" }
  await expect(api.admin.ai.updateConfig({ providers: [moved], aliases })).rejects.toMatchObject({
    code: "AI_KEY_REQUIRED",
  })
})

test("model search", async () => {
  const { api } = await signIn(admin.email)
  const models = await api.admin.ai.searchModels({ q: "deepseek", kind: "chat" })
  expect(models.length).toBeGreaterThan(0)
})
