import type { NextRequest } from "next/server"
import createProxy from "next-intl/middleware"
import { routing } from "./i18n/routing"

const detect = createProxy(routing)
const exact = createProxy({ ...routing, localeDetection: false })

/**
 * Languages only. Just the home page redirects by browser language; other addresses open as they are, so a shared English link doesn't become a 404 for visitors using another language.
 * Sign-in checks are in (workspace)/app/layout.tsx and the backend.
 */
export default function proxy(request: NextRequest) {
  return (request.nextUrl.pathname === "/" ? detect : exact)(request)
}

export const config = { matcher: ["/((?!api|docs-search|_next|.*\\..*).*)"] }
