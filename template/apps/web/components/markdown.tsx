"use client"

import { Streamdown } from "streamdown"

/** Renders untrusted Markdown; dangerous tags and links are filtered out */
export const Markdown = ({ children, className }: { children: string; className?: string }) => (
  <Streamdown className={className}>{children}</Streamdown>
)
