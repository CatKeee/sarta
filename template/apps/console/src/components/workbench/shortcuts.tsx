import { Button } from "@app/ui/components/button"
import { Checkbox } from "@app/ui/components/checkbox"
import { Field, FieldLabel } from "@app/ui/components/field"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Settings2Icon } from "lucide-react"
import { useState } from "react"
import { useTranslations } from "use-intl"
import { useNavItems } from "@/components/app-shell"
import { FormDialog } from "@/components/dialogs"
import { api } from "@/lib/api"
import { CardList, WorkbenchCard } from "./card.tsx"

/** The API takes no more than this */
const MAX = 10

export function ShortcutsCard() {
  const t = useTranslations()
  const [editing, setEditing] = useState(false)
  const pages = useNavItems().filter((item) => item.to !== "/")
  const query = useQuery(api.admin.workbench.shortcuts.queryOptions())
  const saved = query.data
  // Access may have changed since they were picked
  const chosen = saved ? pages.filter((p) => saved.includes(p.to)) : pages.slice(0, 5)
  if (!pages.length) return null
  return (
    <WorkbenchCard
      title={t("workbench.shortcuts.title")}
      description={t("workbench.shortcuts.description")}
      action={
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("workbench.shortcuts.edit")}
          title={t("workbench.shortcuts.edit")}
          // Saving without knowing the current ones would replace them
          disabled={saved === undefined}
          onClick={() => setEditing(true)}
        >
          <Settings2Icon />
        </Button>
      }
    >
      <CardList
        query={{ ...query, data: saved === undefined ? undefined : chosen }}
        empty={t("workbench.shortcuts.empty")}
      >
        {(items) => (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
            {items.map(({ to, title, icon: Icon }) => (
              <li key={to}>
                <Button
                  variant="outline"
                  nativeButton={false}
                  className="h-auto w-full flex-col gap-1.5 py-2.5"
                  render={<Link to={to} />}
                >
                  <Icon className="text-muted-foreground" />
                  <span className="max-w-full truncate">{t(`${title}.title`)}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardList>
      {editing && <Edit pages={pages} initial={chosen.map((p) => p.to)} onClose={() => setEditing(false)} />}
    </WorkbenchCard>
  )
}

function Edit({
  pages,
  initial,
  onClose,
}: {
  pages: ReturnType<typeof useNavItems>
  initial: string[]
  onClose: () => void
}) {
  const t = useTranslations()
  const [paths, setPaths] = useState(initial)
  const save = useMutation(api.admin.workbench.setShortcuts.mutationOptions({ onSuccess: onClose }))
  return (
    <FormDialog
      title={t("workbench.shortcuts.edit")}
      description={t("workbench.shortcuts.limit", { max: MAX })}
      pending={save.isPending}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate({ paths })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {pages.map(({ to, title, icon: Icon }) => {
          const on = paths.includes(to)
          return (
            <Field key={to} orientation="horizontal">
              <Checkbox
                id={`shortcut${to}`}
                checked={on}
                disabled={!on && paths.length >= MAX}
                onCheckedChange={(next) => setPaths(next ? [...paths, to] : paths.filter((p) => p !== to))}
              />
              <FieldLabel htmlFor={`shortcut${to}`} className="font-normal">
                <Icon className="size-4 text-muted-foreground" />
                {t(`${title}.title`)}
              </FieldLabel>
            </Field>
          )
        })}
      </div>
    </FormDialog>
  )
}
