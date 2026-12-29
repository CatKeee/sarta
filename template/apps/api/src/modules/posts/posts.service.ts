import { defaultLocale } from "@app/i18n"
import { appError, found } from "../../core/errors.ts"
import { enqueue } from "../../core/jobs.ts"
import { getSetting } from "../../core/settings.ts"
import { publishPost } from "./posts.jobs.ts"
import * as repo from "./posts.repo.ts"

/** Business rules live here. No HTTP: throw appError, never return status codes */
async function assertSlugFree(slug: string, locale: string, exceptId?: string) {
  const existing = await repo.bySlug(slug, locale)
  if (existing && existing.id !== exceptId) throw appError("POST_SLUG_TAKEN", 409, { slug })
}

export const listPosts = repo.list
export const listCategories = repo.categories
export const getPost = async (id: string) => found(await repo.byId(id))

export async function createPost(input: repo.PostValues) {
  await assertSlugFree(input.slug, input.locale)
  return repo.insert(input)
}

export async function updatePost(id: string, input: repo.PostValues) {
  await assertSlugFree(input.slug, input.locale, id)
  return found(await repo.update(id, input))
}

export async function publish(id: string, at?: Date) {
  const scheduled = at !== undefined && at > new Date()
  const post = found(
    await repo.update(id, { status: scheduled ? "scheduled" : "published", publishedAt: at ?? new Date() }),
  )
  if (scheduled) await enqueue(publishPost, { id, at: at.toISOString() }, { runAt: at })
  return post
}

export const archive = async (id: string) => found(await repo.update(id, { status: "archived" }))

export async function removePost(id: string) {
  const post = await getPost(id)
  await repo.remove(id)
  return post
}

export async function listPublished({
  page,
  category,
  locale = defaultLocale,
}: {
  page: number
  category?: string
  locale?: string
}) {
  return repo.list({
    page,
    pageSize: await getSetting("posts.pageSize"),
    status: "published",
    sort: "publishedAt",
    locale,
    category,
  })
}
export const publishedCategories = (locale: string = defaultLocale) =>
  repo.categories({ locale, status: "published" })
export async function getPublished(slug: string, locale = defaultLocale as string) {
  const post = found(await repo.bySlug(slug, locale))
  if (post.status !== "published") throw appError("NOT_FOUND")
  return post
}
