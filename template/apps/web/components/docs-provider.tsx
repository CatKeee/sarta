"use client"

import { defaultLocale } from "@app/i18n"
import { FrameworkProvider } from "fumadocs-core/framework"
import { RootProvider } from "fumadocs-ui/provider/base"
import Image from "next/image"
import Link from "next/link"
import { useParams, usePathname, useRouter } from "next/navigation"
import type { ComponentProps } from "react"

/** During static rendering, default-language paths carry the locale prefix; in the browser they don't. Strip it so highlighting and previous/next match */
const useDocsPathname = () => usePathname().replace(new RegExp(`^/${defaultLocale}(?=/|$)`), "") || "/"

export function DocsProvider(props: ComponentProps<typeof RootProvider>) {
  return (
    <FrameworkProvider
      usePathname={useDocsPathname}
      useRouter={useRouter}
      useParams={useParams as () => Record<string, string | string[]>}
      Link={Link as never}
      Image={Image as never}
    >
      <RootProvider theme={{ enabled: false }} search={{ options: { api: "/docs-search" } }} {...props} />
    </FrameworkProvider>
  )
}
