import { format } from "date-fns"
import { useFormatter } from "use-intl"

export function useFormat() {
  const f = useFormatter()
  return {
    dateTime: (value: Date | null | undefined) =>
      value ? f.dateTime(value, { dateStyle: "medium", timeStyle: "short" }) : "—",
    date: (value: Date | null | undefined) => (value ? f.dateTime(value, { dateStyle: "medium" }) : "—"),
    weekday: (value: Date) => f.dateTime(value, { month: "long", day: "numeric", weekday: "long" }),
    number: (value: number) => f.number(value),
    bytes: (value: number) => {
      const units = ["B", "KB", "MB", "GB", "TB"]
      const i = Math.min(Math.floor(Math.log2(Math.max(value, 1)) / 10), 4)
      return `${f.number(value / 1024 ** i, { maximumFractionDigits: 1 })} ${units[i]}`
    },
  }
}

/** Dates in the URL are written 2026-01-31 and mean that day where the person is */
export const toDay = (date: Date) => format(date, "yyyy-MM-dd")
export const startOfDay = (day: string) => new Date(`${day}T00:00:00`)
export const endOfDay = (day: string) => new Date(`${day}T23:59:59.999`)
