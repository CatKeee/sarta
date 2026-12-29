/**
 * Website pages, shown in the header, the phone menu and the footer, where they are grouped.
 * Text comes from site.<key> in i18n; extend the key type before adding a page.
 */
export const siteNav: {
  key: "features" | "blog" | "docs" | "download" | "about"
  href: string
  group: "product" | "resources" | "company"
}[] = [
  { key: "features", href: "/features", group: "product" },
  // #if posts
  { key: "blog", href: "/blog", group: "resources" },
  // #endif
  // #if docs-embedded
  { key: "docs", href: "/docs", group: "resources" },
  // #endif
  // #if docs-site
  //~ { key: "docs", href: process.env.DOCS_URL ?? "http://localhost:3002", group: "resources" },
  // #endif
  // #if releases
  { key: "download", href: "/download", group: "product" },
  // #endif
  { key: "about", href: "/about", group: "company" },
]
