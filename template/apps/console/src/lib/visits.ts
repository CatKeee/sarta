/**
 * Which menu pages someone opens, so the workbench can offer the ones they use most. Kept in this browser only and per
 * person, since people may share a computer. Only the latest visits count, so pages no longer used make room for others.
 */
const latest = 50
const key = (staffId: string) => `visits:${staffId}`

function read(staffId: string): unknown[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key(staffId)) ?? "[]")
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export function addVisit(staffId: string, page: string) {
  try {
    localStorage.setItem(key(staffId), JSON.stringify([...read(staffId), page].slice(-latest)))
  } catch {}
}

/** Most used first. Pages used equally often, or never, keep the order they came in */
export function byVisits<T extends { to: string }>(staffId: string, pages: T[]) {
  const visits = read(staffId)
  const count = ({ to }: T) => visits.filter((page) => page === to).length
  return pages.toSorted((a, b) => count(b) - count(a))
}
