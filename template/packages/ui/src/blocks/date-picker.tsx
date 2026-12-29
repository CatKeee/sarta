"use client"

import { Button } from "@app/ui/components/button"
import { Calendar } from "@app/ui/components/calendar"
import { Input } from "@app/ui/components/input"
import { Popover, PopoverContent, PopoverTrigger } from "@app/ui/components/popover"
import { useIsMobile } from "@app/ui/hooks/use-mobile"
import { cn } from "@app/ui/lib/utils"
import { endOfDay, format, startOfDay, startOfMonth, subDays } from "date-fns"
import { CalendarIcon, XIcon } from "lucide-react"
import { useId, useState, type MouseEvent, type KeyboardEvent } from "react"
import { enUS, zhCN } from "react-day-picker/locale"
import { useLocale, useTranslations } from "use-intl"
import { FieldShell, type FieldProps } from "./fields.tsx"

/** Month names and the first day of the week. Add an entry when you add a language */
export const calendarLocales: Record<string, typeof enUS> = { en: enUS, "zh-CN": zhCN }

export interface DateRange {
  from: Date
  to: Date
}
interface Shared {
  id?: string
  /** Also choose hours and minutes. Nothing changes until "Apply" is pressed */
  withTime?: boolean
  /** Up to today, or from today on */
  only?: "past" | "future"
  placeholder?: string
  disabled?: boolean
  clearable?: boolean
  className?: string
  "aria-label"?: string
  "aria-invalid"?: boolean
}
interface Preset {
  label: string
  range: () => DateRange
}
type Draft = Partial<DateRange>

/** From the start of the day n-1 days ago until the end of today */
export const lastDays = (n: number): DateRange => ({
  from: startOfDay(subDays(new Date(), n - 1)),
  to: endOfDay(new Date()),
})

/** Sets HH:mm. The end of a range includes its whole last minute */
function at(day: Date, time: string, end = false) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number)
  const next = new Date(day)
  next.setHours(hours || 0, minutes || 0, end ? 59 : 0, end ? 999 : 0)
  return next
}

function Picker({
  id,
  range,
  value,
  onChange,
  presets = [],
  withTime,
  only,
  placeholder,
  disabled,
  clearable = true,
  className,
  "aria-label": label,
  "aria-invalid": invalid,
}: Shared & {
  range: boolean
  value: Draft
  onChange: (value: Draft) => void
  presets?: Preset[]
}) {
  const t = useTranslations("common.date")
  const locale = useLocale()
  const mobile = useIsMobile()
  const [open, setOpen] = useState(false)
  /** What the panel shows. Only commit() passes it on, so closing the panel drops it */
  const [draft, setDraft] = useState<Draft>({})
  const [times, setTimes] = useState({ from: "00:00", to: "23:59" })

  /** Refreshed when the panel opens, so a page left open overnight still knows today */
  const [now, setNow] = useState(() => new Date())

  const change = (next: boolean) => {
    if (next) {
      setNow(new Date())
      setDraft(value)
      setTimes({
        from: value.from ? format(value.from, "HH:mm") : "00:00",
        to: value.to ? format(value.to, "HH:mm") : "23:59",
      })
    }
    setOpen(next)
  }
  const commit = (next: Draft) => {
    onChange(next)
    setOpen(false)
  }
  /** Without times a range covers its days completely, so callers never have to add a day themselves */
  const finish = ({ from, to }: Draft): Draft => ({
    from: from && (withTime ? at(from, times.from) : startOfDay(from)),
    to: to && (withTime ? at(to, times.to, true) : endOfDay(to)),
  })
  const pick = (day: Date, event: MouseEvent | KeyboardEvent) => {
    let next: Draft = { from: day }
    // The first click starts a range, the second ends it, in either order
    if (range && draft.from && !draft.to) {
      const [from, to] = day < draft.from ? [day, draft.from] : [draft.from, day]
      next = { from, to }
    }
    setDraft(next)
    const complete = !range || !!next.to
    // A double click also skips "Apply"
    if (complete && (!withTime || event.detail === 2)) commit(finish(next))
  }

  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    ...(withTime && { timeStyle: "short" }),
  })
  const text =
    value.from && (value.to ? formatter.formatRange(value.from, value.to) : formatter.format(value.from))
  const ready = finish(draft)
  const valid = !!ready.from && (!range || (!!ready.to && ready.from <= ready.to))
  const year = now.getFullYear()
  const calendar = {
    locale: calendarLocales[locale] ?? enUS,
    captionLayout: "dropdown" as const,
    startMonth: only === "future" ? now : new Date(year - 10, 0),
    endMonth: only === "past" ? now : new Date(year + 10, 11),
    numberOfMonths: range && !mobile ? 2 : 1,
    defaultMonth: value.from ?? now,
    disabled: only && (only === "past" ? { after: now } : { before: now }),
    onDayClick: (day: Date, _: unknown, event: MouseEvent | KeyboardEvent) => pick(day, event),
  }
  const timeInput = (key: "from" | "to", name: string) => (
    <label className="flex flex-1 items-center gap-2 text-sm text-muted-foreground">
      {name}
      <Input
        type="time"
        className="w-auto flex-1 text-foreground"
        value={times[key]}
        onChange={(e) => setTimes({ ...times, [key]: e.target.value })}
      />
    </label>
  )
  const clear = clearable && !!text && !disabled
  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={change}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              disabled={disabled}
              aria-invalid={invalid}
              // Says both what the button is for and what is chosen
              aria-label={label && [label, text].filter(Boolean).join(": ")}
              className={cn(
                "w-full justify-start font-normal",
                clear && "pr-8",
                !text && "text-muted-foreground",
              )}
            />
          }
        >
          <CalendarIcon className="text-muted-foreground" />
          <span className="truncate">{text ?? placeholder ?? t("placeholder")}</span>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto max-w-[calc(100vw-1rem)] gap-0 p-0">
          <div className="flex flex-col md:flex-row">
            {presets.length > 0 && (
              <div className="flex gap-1 overflow-x-auto border-b p-2 md:flex-col md:border-r md:border-b-0">
                {presets.map((p) => (
                  <Button
                    key={p.label}
                    variant="ghost"
                    size="sm"
                    className="shrink-0 justify-start"
                    onClick={() => commit(p.range())}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
            )}
            {range ? (
              <Calendar mode="range" selected={{ from: draft.from, to: draft.to }} {...calendar} />
            ) : (
              <Calendar mode="single" selected={draft.from} {...calendar} />
            )}
          </div>
          {withTime && (
            <div className="flex flex-wrap items-center gap-3 border-t p-2">
              {timeInput("from", range ? t("start") : t("time"))}
              {range && timeInput("to", t("end"))}
              <Button size="sm" className="ml-auto" disabled={!valid} onClick={() => commit(ready)}>
                {t("apply")}
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>
      {clear && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t("clear")}
          className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
          onClick={() => onChange({})}
        >
          <XIcon />
        </Button>
      )}
    </div>
  )
}

export const DatePicker = ({
  value,
  onChange,
  ...props
}: Shared & { value?: Date; onChange: (value: Date | undefined) => void }) => (
  <Picker {...props} range={false} value={{ from: value }} onChange={(v) => onChange(v.from)} />
)

/** `to` is always the last moment of the chosen day or minute, so `createdAt <= to` is all a query needs */
export function DateRangePicker({
  value,
  onChange,
  presets,
  ...props
}: Shared & {
  value?: DateRange
  onChange: (value: DateRange | undefined) => void
  /** Replaces the built-in shortcuts; [] hides them */
  presets?: Preset[]
}) {
  const t = useTranslations("common.date")
  const today = () => new Date()
  const shortcuts: Preset[] = presets ?? [
    { label: t("today"), range: () => lastDays(1) },
    {
      label: t("yesterday"),
      range: () => ({ from: startOfDay(subDays(today(), 1)), to: endOfDay(subDays(today(), 1)) }),
    },
    { label: t("lastDays", { days: 7 }), range: () => lastDays(7) },
    { label: t("lastDays", { days: 30 }), range: () => lastDays(30) },
    { label: t("thisMonth"), range: () => ({ from: startOfMonth(today()), to: endOfDay(today()) }) },
  ]
  return (
    <Picker
      {...props}
      range
      presets={shortcuts}
      value={value ?? {}}
      onChange={({ from, to }) => onChange(from && to ? { from, to } : undefined)}
    />
  )
}

export function DateField({
  label,
  hint,
  error,
  ...props
}: FieldProps & Omit<Shared, "id"> & { value?: Date; onChange: (value: Date | undefined) => void }) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <DatePicker id={id} aria-invalid={!!error || undefined} {...props} />
    </FieldShell>
  )
}
