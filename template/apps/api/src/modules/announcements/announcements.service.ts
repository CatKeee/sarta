import { found } from "../../core/errors.ts"
import * as repo from "./announcements.repo.ts"

export const listAnnouncements = repo.list
/** As many as fit on the workbench */
export const latest = (staffId: string) => repo.latest(staffId, 5)
export const createAnnouncement = (author: string, input: repo.AnnouncementValues) =>
  repo.insert({ ...input, author })
export const updateAnnouncement = async (id: string, input: repo.AnnouncementValues) =>
  found(await repo.update(id, input))
export const removeAnnouncement = async (id: string) => found(await repo.remove(id))
export async function markRead(id: string, staffId: string) {
  found(await repo.byId(id))
  await repo.markRead(id, staffId)
}
