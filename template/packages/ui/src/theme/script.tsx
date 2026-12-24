"use client"

import { themeScript, type Appearance } from "./config.ts"

/**
 * First-paint theme script for Next pages, placed in <head>. Switching language re-renders the root layout in the browser,
 * where the script wouldn't run and React would complain, so there it is marked as plain text and ThemeProvider takes over.
 */
export const ThemeScript = ({ site }: { site?: Partial<Appearance> }) => (
  <script
    type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
    suppressHydrationWarning
    dangerouslySetInnerHTML={{ __html: themeScript(site) }}
  />
)
