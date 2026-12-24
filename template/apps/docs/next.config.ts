import path from "node:path"
import { createMDX } from "fumadocs-mdx/next"
import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

const config: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve(import.meta.dirname, "../.."),
  poweredByHeader: false,
  devIndicators: false,
  transpilePackages: ["@app/config", "@app/i18n", "@app/ui"],
}

export default createMDX()(createNextIntlPlugin("./i18n/request.ts")(config))
