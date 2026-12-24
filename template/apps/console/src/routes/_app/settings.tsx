import { settings, type SettingDef, type SettingKey } from "@app/contract"
import { Button } from "@app/ui/components/button"
import { FieldGroup } from "@app/ui/components/field"
import { Skeleton } from "@app/ui/components/skeleton"
import { Spinner } from "@app/ui/components/spinner"
import { useMutation, useQuery } from "@tanstack/react-query"
import { createFileRoute, useBlocker } from "@tanstack/react-router"
import { SettingsIcon } from "lucide-react"
import { useState, type Dispatch, type SetStateAction } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import { z } from "zod"
import { ImageField } from "@/components/image-field"
import { FormDialog } from "@/components/dialogs"
import {
  NumberField,
  PasswordField,
  SelectField,
  SwitchField,
  TextareaField,
  TextField,
} from "@app/ui/blocks/fields"
import { ErrorState, Page, PageBody, PageFooter, PageTab } from "@/components/page"
import { api } from "@/lib/api"
import { useForm } from "@app/ui/blocks/form"
import { useCan, useMe } from "@/lib/session"

export const Route = createFileRoute("/_app/settings")({
  staticData: {
    nav: { title: "settings", group: "system", order: 0, icon: SettingsIcon, permission: "setting:read" },
  },
  validateSearch: z.object({ tab: z.string().optional().catch(undefined) }),
  component: SettingsPage,
})
type Entry = [SettingKey, SettingDef]
type Draft = Record<string, unknown>
/** Forms are generated from the settings in the contract; those with input "custom" have their own page */
const groups = Map.groupBy(
  (Object.entries(settings) as Entry[]).filter(([, d]) => d.input !== "custom"),
  ([, d]) => d.group,
)
/** Common groups come first; module groups not listed here follow */
const first = ["site", "appearance", "seo", "legal", "mail", "security"]
const ordered = [...groups].sort(([a], [b]) => (first.indexOf(a) + 1 || 99) - (first.indexOf(b) + 1 || 99))

function SettingsPage() {
  const t = useTranslations()
  const { data, error, refetch } = useQuery(api.admin.settings.get.queryOptions())
  const navigate = Route.useNavigate()
  const search = Route.useSearch()
  const tab = ordered.some(([group]) => group === search.tab) ? search.tab! : ordered[0]![0]
  /** Only changed keys. Kept on the page so switching tabs doesn't lose them */
  const [draft, setDraft] = useState<Draft>({})
  const dirty = Object.keys(draft).length > 0
  useBlocker({
    shouldBlockFn: ({ current, next }) =>
      dirty && current.pathname !== next.pathname && !confirm(t("common.unsaved")),
    enableBeforeUnload: () => dirty,
  })
  const page = { title: t("settings.title"), description: t("settings.description") }
  if (!data)
    return (
      <Page {...page}>
        <PageBody narrow>
          {error ? (
            <ErrorState error={error} retry={() => void refetch()} />
          ) : (
            <Skeleton className="h-96 w-full" />
          )}
        </PageBody>
      </Page>
    )
  return (
    <Page
      {...page}
      tabs={{
        value: tab,
        onChange: (next) => void navigate({ search: { tab: next }, replace: true }),
        items: ordered.map(([group, entries]) => ({
          value: group,
          label: t(`settings.groups.${group}` as never),
          badge: entries.some(([key]) => key in draft) && (
            <span className="size-1.5 rounded-full bg-warning">
              <span className="sr-only">{t("settings.unsaved")}</span>
            </span>
          ),
        })),
      }}
    >
      {ordered.map(([group, entries]) => (
        <PageTab key={group} value={group}>
          <Group
            group={group}
            entries={entries}
            values={data.values}
            secrets={data.secrets}
            draft={draft}
            setDraft={setDraft}
          />
        </PageTab>
      ))}
    </Page>
  )
}

function Group({
  group,
  entries,
  values,
  secrets,
  draft,
  setDraft,
}: {
  group: string
  entries: Entry[]
  values: Record<string, unknown>
  secrets: Record<string, boolean>
  draft: Draft
  setDraft: Dispatch<SetStateAction<Draft>>
}) {
  const t = useTranslations()
  const can = useCan()
  /** Save only the changed keys of this group; null clears a secret */
  const changed = Object.fromEntries(entries.filter(([k]) => k in draft).map(([k]) => [k, draft[k]]))
  const dirty = Object.keys(changed).length > 0
  const [invalid, setInvalid] = useState<string[]>([])
  const [testing, setTesting] = useState(false)
  const save = useMutation(
    api.admin.settings.update.mutationOptions({
      onSuccess: (_, { values: saved }) => {
        // Keep keys that changed again while saving
        setDraft((d) =>
          Object.fromEntries(Object.entries(d).filter(([k, v]) => v !== saved[k as SettingKey])),
        )
        toast.success(t("common.saved"))
      },
    }),
  )
  const set = (key: string, value: unknown) => {
    setInvalid((list) => list.filter((k) => k !== key))
    setDraft((d) => {
      const { [key]: _, ...rest } = d
      return value === values[key] || value === undefined ? rest : { ...rest, [key]: value }
    })
  }
  const submit = () => {
    const bad = entries
      .filter(([k, d]) => k in draft && draft[k] !== null && !d.schema.safeParse(draft[k]).success)
      .map(([k]) => k)
    setInvalid(bad)
    if (!bad.length) save.mutate({ values: changed })
  }
  const control = ([key, def]: Entry) => {
    const label = t(`settings.fields.${key}` as never) as string
    const error = invalid.includes(key) ? t("common.validation.invalid") : undefined
    const hintKey = `settings.hints.${key}`
    const hint = t.has(hintKey as never) ? (t(hintKey as never) as string) : undefined
    const value = key in draft ? draft[key] : values[key]
    switch (def.input) {
      case "switch":
        return (
          <SwitchField
            key={key}
            label={label}
            hint={hint}
            error={error}
            checked={value === true}
            onChange={(v) => set(key, v)}
          />
        )
      case "number":
        return (
          <NumberField
            key={key}
            label={label}
            hint={hint}
            error={error}
            value={value as number}
            onChange={(v) => set(key, v)}
          />
        )
      case "textarea":
        return (
          <TextareaField
            key={key}
            label={label}
            hint={hint}
            error={error}
            value={(value as string) ?? ""}
            onChange={(v) => set(key, v)}
          />
        )
      case "select":
        return (
          <SelectField
            key={key}
            label={label}
            hint={hint}
            error={error}
            value={value as string}
            onChange={(v) => set(key, v)}
            options={(def.options ?? []).map((o) => ({ value: o, label: t(`${key}.${o}` as never) }))}
          />
        )
      case "password":
        return (
          <div key={key} className="flex flex-col items-start gap-2">
            <PasswordField
              secret
              label={label}
              error={error}
              value={(draft[key] as string | null | undefined) ?? ""}
              hint={
                draft[key] === null ? t("settings.cleared") : secrets[key] ? t("settings.secretSet") : hint
              }
              onChange={(v) => set(key, v || undefined)}
            />
            {secrets[key] && draft[key] !== null && (
              <Button type="button" variant="ghost" size="sm" onClick={() => set(key, null)}>
                {t("settings.clear")}
              </Button>
            )}
          </div>
        )
      case "image":
        return (
          <ImageField
            key={key}
            purpose="brand"
            wide={key.startsWith("seo.")}
            dark={key.endsWith("Dark")}
            label={label}
            hint={hint}
            error={error}
            disabled={!can("setting:update")}
            value={(value as string) ?? ""}
            onChange={(v) => set(key, v)}
          />
        )
      default:
        return (
          <TextField
            key={key}
            label={label}
            hint={hint}
            error={error}
            value={(value as string) ?? ""}
            onChange={(v) => set(key, v)}
          />
        )
    }
  }
  return (
    <>
      <PageBody narrow>
        <fieldset disabled={!can("setting:update")}>
          <FieldGroup>{entries.map(control)}</FieldGroup>
        </fieldset>
      </PageBody>
      {can("setting:update") && (
        <PageFooter>
          <Button disabled={!dirty || save.isPending} onClick={submit}>
            {save.isPending && <Spinner />}
            {t("common.save")}
          </Button>
          {group === "mail" && (
            <Button variant="outline" onClick={() => setTesting(true)}>
              {t("settings.testMail")}
            </Button>
          )}
          {dirty && <span className="text-xs text-muted-foreground">{t("settings.unsaved")}</span>}
        </PageFooter>
      )}
      {testing && <TestMail onClose={() => setTesting(false)} />}
    </>
  )
}

const TestSchema = z.object({ to: z.email() })
function TestMail({ onClose }: { onClose: () => void }) {
  const t = useTranslations("settings")
  const form = useForm(TestSchema, { to: useMe().email })
  const send = useMutation(
    api.admin.settings.testMail.mutationOptions({
      onSuccess: () => {
        toast.success(t("testMailSent"))
        onClose()
      },
    }),
  )
  return (
    <FormDialog
      title={t("testMail")}
      description={t("testMailHint")}
      submitText={t("testMail")}
      onClose={onClose}
      pending={send.isPending}
      onSubmit={form.submit((v) => send.mutate(v))}
    >
      <TextField
        label={t("testMailTo")}
        type="email"
        value={form.values.to}
        error={form.errors.to}
        onChange={(v) => form.set("to", v)}
      />
    </FormDialog>
  )
}
