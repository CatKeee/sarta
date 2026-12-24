import { useChat } from "@ai-sdk/react"
import { ModelKind } from "@app/contract/modules/ai"
import { Button } from "@app/ui/components/button"
import { FieldGroup } from "@app/ui/components/field"
import { Spinner } from "@app/ui/components/spinner"
import { Textarea } from "@app/ui/components/textarea"
import { useMutation, useQuery } from "@tanstack/react-query"
import { DefaultChatTransport } from "ai"
import { useEffect, useRef, useState } from "react"
import { Streamdown } from "streamdown"
import { useTranslations } from "use-intl"
import { SelectField, TextareaField } from "@app/ui/blocks/fields"
import { api } from "@/lib/api"
import { ModelInput } from "./config.tsx"

type Kind = (typeof ModelKind.options)[number]
const reasonings = ["default", "off", "low", "medium", "high", "max"] as const
const transport = new DefaultChatTransport({ api: "/api/admin/ai/chat" })

export function Playground() {
  const t = useTranslations("ai")
  const [kind, setKind] = useState<Kind>("chat")
  const [model, setModel] = useState("smart")
  const [reasoning, setReasoning] = useState<(typeof reasonings)[number]>("default")
  const [extraText, setExtraText] = useState("")
  let extra: Record<string, unknown> | undefined
  try {
    const parsed: unknown = extraText.trim() ? JSON.parse(extraText) : {}
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
      extra = parsed as Record<string, unknown>
  } catch {}
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <FieldGroup className="shrink-0 border-b p-4 lg:w-80 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <SelectField
          label={t("kind")}
          value={kind}
          onChange={(v) => {
            setKind(v)
            setModel(v === "chat" ? "smart" : "")
          }}
          options={ModelKind.options.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
        />
        <ModelInput label={t("model")} hint={t("modelHint")} kind={kind} value={model} onChange={setModel} />
        {kind === "chat" && (
          <SelectField
            label={t("reasoning")}
            value={reasoning}
            onChange={setReasoning}
            options={reasonings.map((r) => ({ value: r, label: t(`reasonings.${r}`) }))}
          />
        )}
        <TextareaField
          label={t("extra")}
          hint={t("extraHint")}
          error={extra ? undefined : t("invalidJson")}
          className="font-mono"
          placeholder="{}"
          value={extraText}
          onChange={setExtraText}
        />
      </FieldGroup>
      {kind === "chat" ? (
        <Chat
          disabled={!model || !extra}
          body={{ model, extra, ...(reasoning !== "default" && { reasoning }) }}
        />
      ) : (
        <Runner key={kind} kind={kind} model={model} extra={extra} />
      )}
    </div>
  )
}

function Chat({ body, disabled }: { body: Record<string, unknown>; disabled: boolean }) {
  const t = useTranslations()
  const [text, setText] = useState("")
  const { messages, sendMessage, status, error, stop, setMessages } = useChat({ transport })
  const busy = status === "submitted" || status === "streaming"
  // Follow the answer while it is written, unless the person scrolled up to read
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 200) el.scrollTop = el.scrollHeight
  }, [messages])
  const send = () => {
    if (!text.trim() || busy || disabled) return
    void sendMessage({ text }, { body })
    setText("")
  }
  return (
    <div className="flex min-h-96 min-w-0 flex-1 flex-col">
      <div
        ref={scroller}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:px-6"
        aria-live="polite"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={
              m.role === "user"
                ? "max-w-[85%] self-end rounded-lg bg-secondary px-3 py-2 text-sm whitespace-pre-wrap"
                : "text-sm"
            }
          >
            {m.parts.map((part, i) =>
              part.type === "text" ? (
                m.role === "user" ? (
                  part.text
                ) : (
                  <Streamdown key={i}>{part.text}</Streamdown>
                )
              ) : part.type === "reasoning" && part.text ? (
                <details key={i} className="mb-2 text-muted-foreground">
                  <summary className="cursor-pointer">{t("ai.thinking")}</summary>
                  <p className="mt-2 whitespace-pre-wrap">{part.text}</p>
                </details>
              ) : null,
            )}
          </div>
        ))}
        {status === "submitted" && <Spinner />}
        {error && (
          <p role="alert" className="text-sm break-words text-destructive">
            {error.message}
          </p>
        )}
      </div>
      <form
        className="flex shrink-0 flex-col gap-2 border-t p-4"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <Textarea
          value={text}
          aria-label={t("ai.chatPlaceholder")}
          placeholder={t("ai.chatPlaceholder")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
        />
        <div className="flex justify-end gap-2">
          {messages.length > 0 && !busy && (
            <Button type="button" variant="ghost" onClick={() => setMessages([])}>
              {t("ai.clearChat")}
            </Button>
          )}
          {busy ? (
            <Button type="button" variant="outline" onClick={() => void stop()}>
              {t("common.stop")}
            </Button>
          ) : (
            <Button type="submit" disabled={!text.trim() || disabled}>
              {t("common.send")}
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}

function Runner({
  kind,
  model,
  extra,
}: {
  kind: Exclude<Kind, "chat">
  model: string
  extra?: Record<string, unknown>
}) {
  const t = useTranslations("ai")
  const [input, setInput] = useState("")
  const run = useMutation(api.admin.ai.run.mutationOptions())
  const taskId = run.data?.taskId
  // Videos take minutes. A background job checks and saves them; here we only poll for the result
  const task = useQuery(
    api.admin.ai.task.queryOptions({
      input: { taskId: taskId ?? "" },
      enabled: !!taskId,
      refetchInterval: (q) => (q.state.data && q.state.data.status !== "running" ? false : 4000),
    }),
  )
  const urls = run.data?.urls ?? task.data?.urls ?? []
  const busy = run.isPending || (!!taskId && (!task.data || task.data.status === "running") && !task.error)
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:px-6 lg:overflow-y-auto">
      <TextareaField
        label={t("input")}
        hint={t(`inputHints.${kind}`)}
        className="min-h-32"
        value={input}
        onChange={setInput}
      />
      <Button
        className="self-end"
        disabled={!model || !extra || !input.trim() || busy}
        onClick={() => run.mutate({ kind, model, input, extra })}
      >
        {busy && <Spinner />}
        {t(busy ? "running" : "run")}
      </Button>
      {run.data && !busy && (
        <p className="text-sm text-muted-foreground">
          {!taskId && t("elapsed", { seconds: (run.data.ms / 1000).toFixed(1) })}
        </p>
      )}
      {run.data?.text && (
        <pre className="max-h-96 overflow-auto rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
          {run.data.text}
        </pre>
      )}
      {task.data?.error && (
        <p role="alert" className="text-sm text-destructive">
          {task.data.error}
        </p>
      )}
      {urls.map((url) =>
        kind === "image" ? (
          <img key={url} src={url} alt="" className="max-w-full rounded-lg border" />
        ) : kind === "video" ? (
          <video key={url} src={url} controls className="max-w-full rounded-lg" />
        ) : (
          <audio key={url} src={url} controls />
        ),
      )}
    </div>
  )
}
