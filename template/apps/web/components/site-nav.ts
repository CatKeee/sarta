/** Website navigation. Text comes from site.<key> in i18n; extend the key type before adding a page */
export const siteNav: { key: "blog" | "docs" | "download"; href: string }[] = [
  // #if posts
  { key: "blog", href: "/blog" },
  // #endif
  // #if docs-embedded
  { key: "docs", href: "/docs" },
  // #endif
  // #if docs-site
  //~ { key: "docs", href: process.env.DOCS_URL ?? "http://localhost:3002" },
  // #endif
  // #if releases
  { key: "download", href: "/download" },
  // #endif
]
