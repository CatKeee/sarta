import { flexsearchFromSource } from "fumadocs-core/search/flexsearch"
import { source } from "@/lib/docs"

/** Docs search; Chinese is split by character */
export const { GET } = flexsearchFromSource(source, { localeMap: { "zh-CN": "cjk" } })
