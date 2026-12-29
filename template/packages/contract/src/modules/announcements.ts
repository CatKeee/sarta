import { z } from "zod"
import { adminApi, idInput, listOutput, listQuery, ok, period, personalApi } from "../base.ts"

/** Notices for everyone who works in the console, shown on their workbench. Website visitors never see them */
export const permissions = [
  "announcement:read",
  "announcement:create",
  "announcement:update",
  "announcement:delete",
] as const

export const Announcement = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  pinned: z.boolean(),
  author: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
})
export const AnnouncementInput = z.object({
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().max(10_000).default(""),
  pinned: z.boolean().default(false),
})

export const admin = {
  list: adminApi("announcement:read")
    .route({ method: "GET", path: "/admin/announcements" })
    .input(listQuery.extend({ ...period, pinned: z.boolean().optional() }))
    .output(listOutput(Announcement)),
  create: adminApi("announcement:create")
    .route({ method: "POST", path: "/admin/announcements" })
    .input(AnnouncementInput)
    .output(Announcement),
  update: adminApi("announcement:update")
    .route({ method: "PUT", path: "/admin/announcements/{id}" })
    .input(AnnouncementInput.extend({ id: z.string() }))
    .output(Announcement),
  remove: adminApi("announcement:delete")
    .route({ method: "DELETE", path: "/admin/announcements/{id}" })
    .input(idInput)
    .output(ok),
  /** For the workbench: pinned ones first, then the newest */
  latest: personalApi
    .route({ method: "GET", path: "/admin/workbench/announcements" })
    .output(z.array(Announcement.extend({ read: z.boolean() }))),
  markRead: personalApi
    .route({ method: "POST", path: "/admin/workbench/announcements/{id}/read" })
    .input(idInput)
    .output(ok),
}
