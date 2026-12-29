import { os } from "../../core/rpc.ts"
import * as service from "./posts.service.ts"

export const handlers = {
  list: os.public.posts.list.handler(({ input }) => service.listPublished(input)),
  categories: os.public.posts.categories.handler(({ input }) => service.publishedCategories(input.locale)),
  bySlug: os.public.posts.bySlug.handler(({ input }) => service.getPublished(input.slug, input.locale)),
}
