import { z } from "zod"
import { adminApi, defineSettings, idInput, listOutput, listQuery, ok, period, publicApi } from "../base.ts"

/** Example module to model new ones on. You can leave it out when creating a project, or delete it at any time */
export const permissions = ["post:read", "post:create", "post:update", "post:publish", "post:delete"] as const

export const settings = defineSettings({
  "posts.pageSize": {
    group: "posts",
    schema: z.int().min(1).max(50),
    default: 10,
    public: true,
    input: "number",
  },
})

export const PostStatus = z.enum(["draft", "scheduled", "published", "archived"])

export const Post = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  content: z.string(),
  coverUrl: z.string().nullable(),
  category: z.string(),
  locale: z.string(),
  status: PostStatus,
  publishedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const PostInput = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string().trim().min(1).max(200),
  summary: z.string().max(500).default(""),
  content: z.string().max(200_000).default(""),
  coverUrl: z.string().max(500).nullable().default(null),
  /** Free text, one per post. A category exists as long as a post uses it, so there is nothing to manage */
  category: z.string().trim().max(40).default(""),
  locale: z.string().min(2).max(10),
})

const PostSummary = Post.omit({ content: true })
const PostCategory = z.object({ name: z.string(), count: z.int() })
const localeInput = z.object({ locale: z.string().optional() })

/** The module's own error codes: typed, shown by the frontend as errors.<code> */
const slugTaken = { POST_SLUG_TAKEN: { status: 409, data: z.object({ slug: z.string() }) } } as const

export const admin = {
  list: adminApi("post:read")
    .route({ method: "GET", path: "/admin/posts" })
    .input(
      listQuery.extend({
        /** When it went live, or is due to */
        ...period,
        status: PostStatus.optional(),
        locale: z.string().optional(),
        category: z.string().max(40).optional(),
        sort: z.enum(["createdAt", "publishedAt", "title"]).default("createdAt"),
        desc: z.boolean().default(true),
      }),
    )
    .output(listOutput(PostSummary)),
  get: adminApi("post:read").route({ method: "GET", path: "/admin/posts/{id}" }).input(idInput).output(Post),
  /** Categories in use, drafts included, to suggest while editing */
  categories: adminApi("post:read")
    .route({ method: "GET", path: "/admin/post-categories" })
    .input(localeInput)
    .output(z.array(PostCategory)),
  create: adminApi("post:create")
    .route({ method: "POST", path: "/admin/posts" })
    .errors(slugTaken)
    .input(PostInput)
    .output(Post),
  update: adminApi("post:update")
    .route({ method: "PUT", path: "/admin/posts/{id}" })
    .errors(slugTaken)
    .input(PostInput.extend({ id: z.string() }))
    .output(Post),
  /** Without at it publishes now; with a future time a background job publishes it then */
  publish: adminApi("post:publish")
    .route({ method: "POST", path: "/admin/posts/{id}/publish" })
    .input(idInput.extend({ at: z.date().optional() }))
    .output(Post),
  archive: adminApi("post:publish")
    .route({ method: "POST", path: "/admin/posts/{id}/archive" })
    .input(idInput)
    .output(Post),
  remove: adminApi("post:delete")
    .route({ method: "DELETE", path: "/admin/posts/{id}" })
    .input(idInput)
    .output(ok),
}

export const publicRoutes = {
  list: publicApi
    .route({ method: "GET", path: "/public/posts" })
    .input(localeInput.extend({ page: z.int().min(1).default(1), category: z.string().max(40).optional() }))
    .output(listOutput(PostSummary)),
  /** Categories with published posts, the most used first */
  categories: publicApi
    .route({ method: "GET", path: "/public/post-categories" })
    .input(localeInput)
    .output(z.array(PostCategory)),
  bySlug: publicApi
    .route({ method: "GET", path: "/public/posts/{slug}" })
    .input(localeInput.extend({ slug: z.string() }))
    .output(Post),
}
