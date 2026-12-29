import type { Permission } from "@app/contract"

/**
 * Dashboard stats. Modules push theirs from their own admin file; the message key is dashboard.stats.<key>.
 * permission is the one that guards the data being counted: without it, the figure isn't loaded or returned.
 */
export const dashboardStats: { key: string; permission: Permission; load: () => Promise<number> }[] = []
