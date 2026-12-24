import path from "node:path"
// #if docs-embedded
import { createMDX } from "fumadocs-mdx/next"
// #endif
import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

const security = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
]

const config: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve(import.meta.dirname, "../.."),
  poweredByHeader: false,
  devIndicators: false,
  transpilePackages: ["@app/config", "@app/contract", "@app/i18n", "@app/ui"],
  // #if docs-site
  // The navigation links to the separate docs site
  env: { DOCS_URL: process.env.DOCS_URL ?? "http://localhost:3002" },
  // #endif
  headers: async () => [{ source: "/:path*", headers: security }],
  // Browsers always call /api on the same origin. In production the reverse proxy forwards it to the API (see deploy/); this rule is mostly for development
  rewrites: async () => [
    { source: "/api/:path*", destination: `${process.env.API_ORIGIN ?? "http://localhost:3001"}/api/:path*` },
  ],
  experimental: { proxyTimeout: 300_000 },
}

// #if docs-embedded
export default createMDX()(createNextIntlPlugin("./i18n/request.ts")(config))
// #endif
// #if !(docs-embedded)
//~ export default createNextIntlPlugin("./i18n/request.ts")(config)
// #endif
