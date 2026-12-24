import type { ApiOutputs } from "@app/contract"
import { AliasConfig, ProviderConfig, type AiConfig } from "@app/contract/modules/ai"
import { Alert, AlertDescription } from "@app/ui/components/alert"
import { Badge } from "@app/ui/components/badge"
import { Button } from "@app/ui/components/button"
import { Input } from "@app/ui/components/input"
import { Field, FieldDescription, FieldError, FieldLabel } from "@app/ui/components/field"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useDeferredValue, useId, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { useTranslations } from "use-intl"
import type { z } from "zod"
import { FormDialog, useConfirm } from "@/components/dialogs"
import { SelectField, SwitchField, TextareaField, TextField } from "@app/ui/blocks/fields"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { useForm } from "@app/ui/blocks/form"
import { useCan } from "@/lib/session"

type ConfigView = ApiOutputs["admin"]["ai"]["getConfig"]
type Provider = z.output<typeof ProviderConfig>
type Alias = z.output<typeof AliasConfig>
const lines = (text: string) =>
  text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)

/** Model input: the catalog only suggests, any other ID can be typed too */
export function ModelInput({
  label,
  hint,
  error,
  value,
  onChange,
  kind,
}: {
  label: string
  hint?: string
  error?: string
  value: string
  onChange: (value: string) => void
  kind?: ApiOutputs["admin"]["ai"]["searchModels"][number]["kind"]
}) {
  const id = useId()
  const q = useDeferredValue(value)
  const { data = [] } = useQuery(
    api.admin.ai.searchModels.queryOptions({ input: { q, kind }, staleTime: 300_000 }),
  )
  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        list={`${id}-list`}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error || undefined}
      />
      <datalist id={`${id}-list`}>
        {data.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </datalist>
      {error ? <FieldError>{error}</FieldError> : hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  )
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
const list = "divide-y rounded-lg border bg-card"
const row = "flex items-center gap-3 px-4 py-3 text-sm"

export function AiConfigPanel({ data }: { data: ConfigView }) {
  const t = useTranslations()
  const editable = useCan()("ai:update")
  const confirm = useConfirm()
  const [provider, setProvider] = useState<{ index: number }>()
  const [alias, setAlias] = useState<{ index: number }>()
  const save = useMutation(
    api.admin.ai.updateConfig.mutationOptions({ onSuccess: () => toast.success(t("common.saved")) }),
  )
  const { config, presets } = data
  const update = (patch: Partial<AiConfig>) => save.mutateAsync({ ...config, ...patch })
  /** An index equal to the length means a new entry */
  const put = <T,>(items: T[], index: number, item: T) =>
    index < items.length ? items.with(index, item) : [...items, item]
  const configured = new Set(config.providers.map((p) => p.id))
  const fromEnv = presets.filter((p) => p.envConfigured && !configured.has(p.id))
  return (
    <div className="flex flex-col gap-8">
      {data.warnings.map((w) => (
        <Alert key={w.model}>
          <AlertDescription>{t("ai.sunset", { model: w.model, date: w.sunset })}</AlertDescription>
        </Alert>
      ))}
      <Section
        title={t("ai.providers")}
        action={
          editable && (
            <Button size="sm" onClick={() => setProvider({ index: config.providers.length })}>
              {t("ai.addProvider")}
            </Button>
          )
        }
      >
        {!config.providers.length && !fromEnv.length ? (
          <p className="text-sm text-muted-foreground">{t("ai.noProviders")}</p>
        ) : (
          <ul className={list}>
            {config.providers.map((p, index) => (
              <li key={p.id} className={row}>
                <span className="font-medium">{presets.find((x) => x.id === p.preset)?.name ?? p.id}</span>
                <code className="text-xs text-muted-foreground">{p.id}</code>
                <span className="flex-1 text-right text-muted-foreground">
                  {t("ai.keys", { count: p.apiKeys.length })}
                </span>
                {!p.enabled && <Badge variant="outline">{t("common.disabled")}</Badge>}
                {editable && (
                  <RowMenu
                    actions={[
                      { label: t("common.edit"), onClick: () => setProvider({ index }) },
                      {
                        label: t("common.delete"),
                        destructive: true,
                        onClick: () =>
                          confirm({
                            title: t("common.confirmDelete", { name: p.id }),
                            description: t("common.irreversible"),
                            action: () => update({ providers: config.providers.toSpliced(index, 1) }),
                          }),
                      },
                    ]}
                  />
                )}
              </li>
            ))}
            {fromEnv.map((p) => (
              <li key={p.id} className={row}>
                <span className="font-medium">{p.name}</span>
                <span className="flex-1 text-right text-muted-foreground">
                  {t("ai.fromEnv", { name: p.env })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section
        title={t("ai.aliases")}
        action={
          editable && (
            <Button size="sm" variant="outline" onClick={() => setAlias({ index: config.aliases.length })}>
              {t("ai.addAlias")}
            </Button>
          )
        }
      >
        {config.aliases.length > 0 && (
          <ul className={list}>
            {config.aliases.map((a, index) => (
              <li key={a.alias} className={row}>
                <span className="font-medium">{a.alias}</span>
                <span className="min-w-0 flex-1 truncate text-right text-muted-foreground">
                  {[a.model, ...a.fallbacks].join(" → ")}
                </span>
                {editable && (
                  <RowMenu
                    actions={[
                      { label: t("common.edit"), onClick: () => setAlias({ index }) },
                      {
                        label: t("common.delete"),
                        destructive: true,
                        onClick: () =>
                          confirm({
                            title: t("common.confirmDelete", { name: a.alias }),
                            description: t("common.irreversible"),
                            action: () => update({ aliases: config.aliases.toSpliced(index, 1) }),
                          }),
                      },
                    ]}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      {provider && (
        <ProviderForm
          data={data}
          value={config.providers[provider.index]}
          pending={save.isPending}
          onClose={() => setProvider(undefined)}
          onSubmit={(v) =>
            void update({ providers: put(config.providers, provider.index, v) }).then(
              () => setProvider(undefined),
              () => {},
            )
          }
        />
      )}
      {alias && (
        <AliasForm
          value={config.aliases[alias.index]}
          pending={save.isPending}
          onClose={() => setAlias(undefined)}
          onSubmit={(v) =>
            void update({ aliases: put(config.aliases, alias.index, v) }).then(
              () => setAlias(undefined),
              () => {},
            )
          }
        />
      )}
    </div>
  )
}

function ProviderForm({
  data,
  value,
  pending,
  onClose,
  onSubmit,
}: {
  data: ConfigView
  value?: Provider
  pending: boolean
  onClose: () => void
  onSubmit: (value: Provider) => void
}) {
  const t = useTranslations("ai")
  const enabled = useTranslations("common")("enable")
  const first = data.presets[0]?.id ?? "custom"
  const form = useForm(
    ProviderConfig,
    value ?? { id: first, preset: first, baseURL: "", protocol: "", apiKeys: [], enabled: true },
  )
  const { values, errors, set } = form
  const [keys, setKeys] = useState((value?.apiKeys ?? []).join("\n"))
  const preset = data.presets.find((p) => p.id === values.preset)
  const custom = values.preset === "custom"
  return (
    <FormDialog
      title={t(value ? "editProvider" : "addProvider")}
      pending={pending}
      onClose={onClose}
      onSubmit={form.submit((v) => onSubmit({ ...v, apiKeys: lines(keys) }))}
    >
      {!value && (
        <SelectField
          label={t("provider")}
          value={values.preset}
          options={[
            ...data.presets.map((p) => ({ value: p.id, label: p.name })),
            { value: "custom", label: t("custom") },
          ]}
          onChange={(v) => {
            set("preset", v)
            set("id", v === "custom" ? "" : v)
            set("protocol", v === "custom" ? (data.protocols[0] ?? "") : "")
          }}
        />
      )}
      {!value && (
        <TextField
          label={t("providerId")}
          hint={t("providerIdHint")}
          value={values.id}
          error={errors.id}
          onChange={(v) => set("id", v)}
        />
      )}
      {custom && (
        <SelectField
          label={t("protocol")}
          value={values.protocol ?? ""}
          onChange={(v) => set("protocol", v)}
          options={data.protocols.map((p) => ({ value: p, label: p }))}
        />
      )}
      <TextField
        label={t("baseURL")}
        type="url"
        placeholder={preset?.baseURL}
        hint={custom ? undefined : t("baseURLHint")}
        value={values.baseURL ?? ""}
        error={errors.baseURL}
        onChange={(v) => set("baseURL", v)}
      />
      <TextareaField
        label={t("apiKeys")}
        hint={t("apiKeysHint")}
        className="font-mono"
        autoComplete="off"
        spellCheck={false}
        value={keys}
        onChange={setKeys}
      />
      <SwitchField label={enabled} checked={values.enabled ?? true} onChange={(v) => set("enabled", v)} />
    </FormDialog>
  )
}

function AliasForm({
  value,
  pending,
  onClose,
  onSubmit,
}: {
  value?: Alias
  pending: boolean
  onClose: () => void
  onSubmit: (value: Alias) => void
}) {
  const t = useTranslations("ai")
  const form = useForm(AliasConfig, value ?? { alias: "", model: "", fallbacks: [] })
  const [fallbacks, setFallbacks] = useState((value?.fallbacks ?? []).join("\n"))
  return (
    <FormDialog
      title={t(value ? "editAlias" : "addAlias")}
      pending={pending}
      onClose={onClose}
      onSubmit={form.submit((v) => onSubmit({ ...v, fallbacks: lines(fallbacks) }))}
    >
      <TextField
        label={t("alias")}
        placeholder="smart"
        value={form.values.alias}
        error={form.errors.alias}
        onChange={(v) => form.set("alias", v)}
      />
      <ModelInput
        label={t("model")}
        hint={t("modelHint")}
        value={form.values.model}
        error={form.errors.model}
        onChange={(v) => form.set("model", v)}
      />
      <TextareaField
        label={t("fallbacks")}
        hint={t("fallbacksHint")}
        value={fallbacks}
        onChange={setFallbacks}
      />
    </FormDialog>
  )
}
