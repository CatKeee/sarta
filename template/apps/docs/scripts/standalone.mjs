// Next's standalone output lacks the static files; add them so node can start it directly
import { cpSync } from "node:fs"

const target = ".next/standalone/apps/docs"
cpSync(".next/static", `${target}/.next/static`, { recursive: true })
cpSync("public", `${target}/public`, { recursive: true })
