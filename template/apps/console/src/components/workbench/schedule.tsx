import type { ApiOutputs } from "@app/contract"
import { EventInput } from "@app/contract/modules/workbench"
import { calendarLocales, DateField } from "@app/ui/blocks/date-picker"
import { TextField } from "@app/ui/blocks/fields"
import { useForm } from "@app/ui/blocks/form"
import { Button } from "@app/ui/components/button"
import { Calendar } from "@app/ui/components/calendar"
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { addDays, endOfMonth, isSameDay, set, startOfMonth } from "date-fns"
import { PlusIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { useLocale, useTranslations } from "use-intl"
import { FormDialog } from "@/components/dialogs"
import { api } from "@/lib/api"
import { useFormat } from "@/lib/format"
import { CardList, WorkbenchCard } from "./card.tsx"

type Event = ApiOutputs["admin"]["workbench"]["events"][number]

/** The person's own schedule: days with something on have a dot, the chosen day's entries are listed below */
export function ScheduleCard() {
  const t = useTranslations("workbench.schedule")
  const f = useFormat()
  const locale = useLocale()
  const [month, setMonth] = useState(() => new Date())
  const [day, setDay] = useState(() => new Date())
  const [editing, setEditing] = useState<Event | "new">()
  const query = useQuery(
    api.admin.workbench.events.queryOptions({
      // The grid also shows a few days of the months before and after
      input: { from: addDays(startOfMonth(month), -7), to: addDays(endOfMonth(month), 14) },
      placeholderData: keepPreviousData,
    }),
  )
  const remove = useMutation(api.admin.workbench.removeEvent.mutationOptions())
  const events = query.data ?? []
  return (
    <WorkbenchCard
      title={t("title")}
      description={t("description")}
      action={
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("add")}
          title={t("add")}
          onClick={() => setEditing("new")}
        >
          <PlusIcon />
        </Button>
      }
    >
      <Calendar
        mode="single"
        required
        locale={calendarLocales[locale]}
        month={month}
        onMonthChange={setMonth}
        selected={day}
        onSelect={setDay}
        className="p-0"
        classNames={{ root: "w-full" }}
        modifiers={{ busy: events.map((e) => e.startsAt) }}
        modifiersClassNames={{
          busy: "after:pointer-events-none after:absolute after:bottom-1 after:left-1/2 after:z-20 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-primary data-[selected=true]:after:bg-primary-foreground",
        }}
      />
      <div className="mt-3 border-t pt-3">
        <h4 className="mb-1 text-xs text-muted-foreground">{f.weekday(day)}</h4>
        <CardList
          query={{ ...query, data: query.data?.filter((e) => isSameDay(e.startsAt, day)) }}
          empty={t("empty")}
        >
          {(list) => (
            <ul className="-mx-1.5 flex flex-col">
              {list.map((event) => (
                <li
                  key={event.id}
                  className="group/event flex items-center gap-2 rounded-md pr-1 focus-within:bg-muted hover:bg-muted"
                >
                  <button
                    type="button"
                    title={t("edit")}
                    className="flex min-w-0 flex-1 items-baseline gap-2.5 rounded-md px-1.5 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => setEditing(event)}
                  >
                    <time
                      dateTime={event.startsAt.toISOString()}
                      className="shrink-0 text-xs text-muted-foreground tabular-nums"
                    >
                      {f.time(event.startsAt)}
                    </time>
                    <span className="min-w-0 wrap-anywhere">{event.title}</span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t("remove", { title: event.title })}
                    className="text-muted-foreground group-focus-within/event:opacity-100 group-hover/event:opacity-100 pointer-fine:opacity-0"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate({ id: event.id })}
                  >
                    <XIcon />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardList>
      </div>
      {editing && (
        <Editor
          event={editing === "new" ? undefined : editing}
          day={day}
          onSaved={(at) => {
            setDay(at)
            setMonth(at)
          }}
          onClose={() => setEditing(undefined)}
        />
      )}
    </WorkbenchCard>
  )
}

function Editor({
  event,
  day,
  onSaved,
  onClose,
}: {
  event?: Event
  /** Suggested for new entries */
  day: Date
  onSaved: (at: Date) => void
  onClose: () => void
}) {
  const t = useTranslations("workbench.schedule")
  const form = useForm(EventInput, {
    title: event?.title ?? "",
    startsAt: event?.startsAt ?? set(day, { hours: 9, minutes: 0, seconds: 0, milliseconds: 0 }),
  })
  const { values, errors, set: change } = form
  const options = {
    onSuccess: (saved: Event) => {
      onSaved(saved.startsAt)
      onClose()
    },
  }
  const add = useMutation(api.admin.workbench.addEvent.mutationOptions(options))
  const update = useMutation(api.admin.workbench.updateEvent.mutationOptions(options))
  return (
    <FormDialog
      title={t(event ? "edit" : "add")}
      pending={add.isPending || update.isPending}
      onClose={onClose}
      onSubmit={form.submit((v) => (event ? update.mutate({ id: event.id, ...v }) : add.mutate(v)))}
    >
      <TextField
        autoFocus
        label={t("what")}
        value={values.title}
        error={errors.title}
        maxLength={200}
        onChange={(v) => change("title", v)}
      />
      <DateField
        label={t("when")}
        withTime
        clearable={false}
        value={values.startsAt}
        error={errors.startsAt}
        onChange={(v) => v && change("startsAt", v)}
      />
    </FormDialog>
  )
}
