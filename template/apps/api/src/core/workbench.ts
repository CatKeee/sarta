import type { Permission } from "@app/contract"
import type { NewsKind } from "@app/contract/modules/workbench"

/**
 * What modules add to the workbench, from their own admin file. permission guards the data behind it:
 * people without it get neither the figure nor the news.
 */

/** A figure for today; the message key is workbench.today.<key>. load counts between two moments, both included */
export const todayStats: {
  key: string
  order: number
  permission: Permission
  load: (from: Date, to: Date) => Promise<number>
}[] = []

export interface NewsItem {
  id: string
  title: string
  at: Date
}
/** Something worth knowing about. load returns the newest ones since a moment */
export const newsSources: {
  kind: NewsKind
  permission: Permission
  load: (since: Date, limit: number) => Promise<NewsItem[]>
}[] = []
