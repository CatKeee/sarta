import { id, index, str, table, time, uniqueIndex } from "../../core/db/columns.ts"

export const posts = table(
  "posts",
  {
    id: id(),
    slug: str().notNull(),
    locale: str().notNull(),
    title: str().notNull(),
    summary: str().notNull().default(""),
    content: str().notNull().default(""),
    coverUrl: str(),
    category: str().notNull().default(""),
    status: str().$type<"draft" | "scheduled" | "published" | "archived">().notNull().default("draft"),
    publishedAt: time(),
    createdAt: time()
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: time()
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (t) => [
    // Translations of the same post share a slug
    uniqueIndex("posts_slug_locale_unique").on(t.slug, t.locale),
    index("posts_status_published_idx").on(t.status, t.publishedAt),
  ],
)
