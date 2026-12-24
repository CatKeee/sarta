import { APICallError, type RerankingModelV4 } from "@ai-sdk/provider"

/** Cohere-shaped rerank API, used by Jina, SiliconFlow, Together, Alibaba's compatible mode and others */
export function cohereRerank(s: {
  name: string
  modelId: string
  baseURL?: string
  apiKey: string
  fetch: typeof fetch
}): RerankingModelV4 {
  // Alibaba's compatible path is unusual: /compatible-api/v1/reranks
  const url = s.baseURL?.includes("dashscope")
    ? `${new URL(s.baseURL).origin}/compatible-api/v1/reranks`
    : `${s.baseURL?.replace(/\/$/, "")}/rerank`
  return {
    specificationVersion: "v4",
    provider: s.name,
    modelId: s.modelId,
    async doRerank({ documents, query, topN, abortSignal, headers }) {
      const values =
        documents.type === "text" ? documents.values : documents.values.map((v) => JSON.stringify(v))
      const body = { model: s.modelId, query, documents: values, ...(topN ? { top_n: topN } : {}) }
      const response = await s.fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${s.apiKey}`,
          ...(headers as Record<string, string>),
        },
        body: JSON.stringify(body),
        signal: abortSignal,
      })
      const text = await response.text()
      if (!response.ok)
        throw new APICallError({
          message: `rerank ${response.status}`,
          url,
          requestBodyValues: body,
          statusCode: response.status,
          responseBody: text,
        })
      const json = JSON.parse(text) as { results: { index: number; relevance_score: number }[] }
      return { ranking: json.results.map((r) => ({ index: r.index, relevanceScore: r.relevance_score })) }
    },
  }
}
