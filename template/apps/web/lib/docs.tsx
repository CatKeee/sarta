import { defaultLocale, locales, type Locale } from "@app/i18n"
import { zhCN } from "@fumadocs/language/zh-cn"
import { defineI18n } from "fumadocs-core/i18n"
import { loader } from "fumadocs-core/source"
import { defineDocs } from "fumadocs-mdx/macro"
import { uiTranslations } from "fumadocs-ui/i18n"

/** Docs: MDX in content/docs. English is xx.mdx, other languages xx.<locale>.mdx; missing translations fall back to English */
const docs = defineDocs({ dir: "content/docs" })
export const docsI18n = defineI18n({
  languages: [...locales] as Locale[],
  defaultLanguage: defaultLocale,
  hideLocale: "default-locale",
})
export const docsTranslations = docsI18n.translations().extend(uiTranslations()).preset("zh-CN", zhCN())
export const source = loader({ baseUrl: "/docs", i18n: docsI18n, source: docs.toFumadocsSource() })
