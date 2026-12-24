import http from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest"
import { createAI, generateText, streamText, type AiSettings, type UsageEvent } from "../src/index.ts"

// Uses a local mock server to check what is actually sent and that failures switch correctly
let server: http.Server
let base = ""
let requests: { url: string; key: string; body: any }[] = []
let failWith: Record<string, number> = {}

beforeAll(async () => {
  server = http.createServer((req, res) => {
    let raw = ""
    req
      .on("data", (d) => (raw += d))
      .on("end", () => {
        const key = String(
          req.headers.authorization ?? req.headers["x-api-key"] ?? req.headers["x-goog-api-key"],
        ).replace("Bearer ", "")
        const body = raw ? JSON.parse(raw) : {}
        requests.push({ url: req.url!, key, body })
        res.setHeader("content-type", "application/json")
        if (failWith[key]) {
          res.statusCode = failWith[key]
          return res.end(JSON.stringify({ error: { message: "mock failure" } }))
        }
        if (req.url!.includes("rerank"))
          return res.end(JSON.stringify({ results: [{ index: 1, relevance_score: 0.9 }] }))
        if (req.url!.includes("embeddings"))
          return res.end(
            JSON.stringify({
              data: [{ index: 0, embedding: [1, 2] }],
              usage: { prompt_tokens: 3, total_tokens: 3 },
            }),
          )
        if (req.url!.includes("/messages"))
          return res.end(
            JSON.stringify({
              id: "1",
              type: "message",
              role: "assistant",
              model: "m",
              content: [{ type: "text", text: "claude" }],
              stop_reason: "end_turn",
              usage: { input_tokens: 1, output_tokens: 1 },
            }),
          )
        if (req.url!.includes("generateContent"))
          return res.end(
            JSON.stringify({
              candidates: [{ content: { role: "model", parts: [{ text: "gemini" }] }, finishReason: "STOP" }],
              usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
            }),
          )
        if (body.stream) {
          res.setHeader("content-type", "text/event-stream")
          const chunk = (o: object) =>
            res.write(
              `data: ${JSON.stringify({ id: "1", object: "chat.completion.chunk", created: 1, model: "m", ...o })}\n\n`,
            )
          chunk({ choices: [{ index: 0, delta: { role: "assistant", content: "hel" } }] })
          chunk({ choices: [{ index: 0, delta: { content: "lo" }, finish_reason: "stop" }] })
          chunk({ choices: [], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } })
          return res.end("data: [DONE]\n\n")
        }
        res.end(
          JSON.stringify({
            id: "1",
            object: "chat.completion",
            created: 1,
            model: "m",
            choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
            usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
          }),
        )
      })
  })
  await new Promise<void>((r) => server.listen(0, r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => void server.close())
beforeEach(() => {
  requests = []
  failWith = {}
})

const usage: UsageEvent[] = []
const make = (over: Partial<AiSettings> = {}) =>
  createAI({
    onWarning: () => {},
    onUsage: (e) => usage.push(e),
    settings: () => ({
      providers: [
        { id: "deepseek", preset: "deepseek", baseURL: `${base}/v1`, apiKeys: ["k1", "k2"] },
        { id: "alibaba", preset: "alibaba", baseURL: `${base}/v1`, apiKeys: ["ali"] },
        { id: "anthropic", preset: "anthropic", baseURL: `${base}/v1`, apiKeys: ["ant"] },
        { id: "google", preset: "google", baseURL: `${base}/v1beta`, apiKeys: ["goo"] },
        {
          id: "mine",
          preset: "custom",
          protocol: "openai-compatible",
          baseURL: `${base}/v1`,
          apiKeys: ["mine"],
        },
        { id: "jina", preset: "jina", baseURL: `${base}/v1`, apiKeys: ["jina"] },
      ],
      aliases: [{ alias: "smart", model: "deepseek/not-in-catalog", fallbacks: ["mine/backup"] }],
      ...over,
    }),
  })

test("unlisted models and unknown parameters are sent as is (four protocols)", async () => {
  const ai = make()
  for (const ref of ["mine/released-today", "anthropic/released-today", "google/released-today"]) {
    await generateText({
      model: ai.model(ref, { extra: { brand_new: { a: 1 } } }),
      prompt: "hi",
      maxRetries: 0,
    })
    expect(requests.at(-1)!.body.brand_new).toEqual({ a: 1 })
    expect(JSON.stringify(requests.at(-1))).toContain("released-today")
  }
})

test("reasoning is translated for each provider", async () => {
  const ai = make()
  const send = async (ref: string, reasoning: "off" | "low") => {
    await generateText({ model: ai.model(ref, { reasoning }), prompt: "hi", maxRetries: 0 })
    return requests.at(-1)!.body
  }
  expect(await send("deepseek/deepseek-v4-pro", "off")).toMatchObject({ thinking: { type: "disabled" } })
  expect(await send("deepseek/deepseek-v4-pro", "low")).toMatchObject({
    thinking: { type: "enabled" },
    reasoning_effort: "low",
  })
  expect(await send("alibaba/some-qwen", "off")).toMatchObject({ enable_thinking: false })
})

test("rate limits switch to the next key and skip the resting one", async () => {
  const ai = make()
  failWith = { k1: 429 }
  await generateText({ model: ai.model("smart"), prompt: "hi", maxRetries: 0 })
  expect(requests.map((r) => r.key)).toEqual(["k1", "k2"])
  requests = []
  await generateText({ model: ai.model("smart"), prompt: "hi", maxRetries: 0 })
  expect(requests.map((r) => r.key)).toEqual(["k2"])
})

test("upstream failures use the fallback model; bad requests don't", async () => {
  failWith = { k1: 503, k2: 503 }
  await generateText({ model: make().model("smart"), prompt: "hi", maxRetries: 0 })
  expect(requests.map((r) => r.body.model)).toEqual(["not-in-catalog", "backup"])
  requests = []
  failWith = { k1: 400 }
  await expect(generateText({ model: make().model("smart"), prompt: "hi", maxRetries: 0 })).rejects.toThrow()
  expect(requests).toHaveLength(1)
})

test("streams and reports usage and cost", async () => {
  usage.length = 0
  const r = streamText({ model: make().model("deepseek/deepseek-v4-pro"), prompt: "hi" })
  expect(await r.text).toBe("hello")
  expect(usage[0]).toMatchObject({ kind: "chat", inputTokens: 10, outputTokens: 5 })
  expect(usage[0]!.cost).toBeGreaterThan(0)
})

test("embeddings and rerank", async () => {
  const ai = make()
  expect((await ai.embed({ model: "mine/emb", values: ["a"] })).embeddings).toEqual([[1, 2]])
  expect((await ai.rerank({ model: "jina/r", query: "q", documents: ["a", "b"] })).ranking).toEqual([
    { index: 1, score: 0.9 },
  ])
})

test("a missing alias gives a clear message", async () => {
  await expect(generateText({ model: make().model("missing"), prompt: "hi", maxRetries: 0 })).rejects.toThrow(
    /missing/,
  )
})
