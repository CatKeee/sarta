import { dashboardStats } from "../../core/dashboard.ts"
import { os } from "../../core/rpc.ts"
import { fileReferences } from "../../core/storage.ts"
import { newsSources, todayStats } from "../../core/workbench.ts"
import { countPublished, countPublishedBetween, publishedSince, usesFile } from "./posts.repo.ts"
import * as service from "./posts.service.ts"

dashboardStats.push({ key: "posts", permission: "post:read", load: countPublished })
todayStats.push({
  key: "publishedPosts",
  order: 20,
  permission: "post:read",
  load: countPublishedBetween,
})
newsSources.push({ kind: "postPublished", permission: "post:read", load: publishedSince })
fileReferences.push(usesFile)

/** Handlers do three things: read input, call the service, add audit details. Permissions are declared in the contract and checked centrally */
export const handlers = {
  list: os.admin.posts.list.handler(({ input }) => service.listPosts(input)),
  get: os.admin.posts.get.handler(({ input }) => service.getPost(input.id)),
  categories: os.admin.posts.categories.handler(({ input }) => service.listCategories(input)),
  create: os.admin.posts.create.handler(({ input, context }) => {
    context.audit({ target: input.title })
    return service.createPost(input)
  }),
  update: os.admin.posts.update.handler(({ input: { id, ...values }, context }) => {
    context.audit({ target: values.title })
    return service.updatePost(id, values)
  }),
  publish: os.admin.posts.publish.handler(async ({ input, context }) => {
    const post = await service.publish(input.id, input.at)
    context.audit({ target: post.title })
    return post
  }),
  archive: os.admin.posts.archive.handler(async ({ input, context }) => {
    const post = await service.archive(input.id)
    context.audit({ target: post.title })
    return post
  }),
  remove: os.admin.posts.remove.handler(async ({ input, context }) => {
    context.audit({ target: (await service.removePost(input.id)).title })
    return { ok: true as const }
  }),
}
