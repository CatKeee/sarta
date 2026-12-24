/** Dashboard stats. Modules push theirs from their own admin file; the message key is dashboard.stats.<key> */
export const dashboardStats: { key: string; load: () => Promise<number> }[] = []
