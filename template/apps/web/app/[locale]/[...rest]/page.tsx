import { notFound } from "next/navigation"

/** Unmatched addresses also get the localized 404 page */
export default function CatchAll() {
  notFound()
}
