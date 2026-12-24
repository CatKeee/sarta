"use client"

import { useChat } from "@ai-sdk/react"
import { Button } from "@app/ui/components/button"
import { Spinner } from "@app/ui/components/spinner"
import { Textarea } from "@app/ui/components/textarea"
import { DefaultChatTransport } from "ai"
import { ArrowUpIcon, SquareIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useEffect, useRef, useState } from "react"
import { Markdown } from "./markdown"

const transport = new DefaultChatTransport({ api: "/api/ai/chat" })

/** Example: streaming chat. The smart alias in the console decides the model */
export function Chat() {
  const t = useTranslations()
  const [text, setText] = useState("")
  const { messages, sendMessage, status, error, stop, setMessages, regenerate } = useChat({ transport })
  const end = useRef<HTMLDivElement>(null)
  const busy = status === "submitted" || status === "streaming"
  useEffect(() => {
    void end.current?.scrollIntoView({ block: "end" })
  }, [messages.length])
  const send = () => {
    if (!text.trim() || busy) return
    void sendMessage({ text })
    setText("")
  }
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4">
      <div className="flex flex-1 flex-col gap-6 py-6" aria-live="polite">
        {!messages.length && (
          <div className="m-auto flex flex-col gap-1 text-center">
            <h1 className="text-xl font-semibold">{t("chat.emptyTitle")}</h1>
            <p className="text-sm text-muted-foreground">{t("chat.emptyHint")}</p>
          </div>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={
              m.role === "user"
                ? "max-w-[85%] self-end rounded-xl bg-secondary px-4 py-2.5 whitespace-pre-wrap"
                : "min-w-0"
            }
          >
            {m.parts.map((part, i) =>
              part.type === "text" ? (
                m.role === "user" ? (
                  part.text
                ) : (
                  <Markdown key={i} className="article">
                    {part.text}
                  </Markdown>
                )
              ) : part.type === "reasoning" && part.text ? (
                <details key={i} className="mb-3 text-sm text-muted-foreground">
                  <summary className="cursor-pointer">{t("chat.thinking")}</summary>
                  <p className="mt-2 whitespace-pre-wrap">{part.text}</p>
                </details>
              ) : null,
            )}
          </div>
        ))}
        {status === "submitted" && <Spinner />}
        {error && (
          <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
            {t("chat.failed")}
            <Button size="sm" variant="outline" onClick={() => void regenerate()}>
              {t("common.retry")}
            </Button>
          </div>
        )}
        <div ref={end} className="scroll-mb-40" />
      </div>
      <form
        className="sticky bottom-0 bg-background pb-4"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <div className="flex items-end gap-2 rounded-xl border border-input bg-card p-2 focus-within:border-ring">
          <Textarea
            value={text}
            rows={1}
            aria-label={t("chat.placeholder")}
            placeholder={t("chat.placeholder")}
            className="max-h-48 min-h-9 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send()
              }
            }}
          />
          {busy ? (
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={t("common.stop")}
              onClick={() => void stop()}
            >
              <SquareIcon />
            </Button>
          ) : (
            <Button type="submit" size="icon" aria-label={t("common.send")} disabled={!text.trim()}>
              <ArrowUpIcon />
            </Button>
          )}
        </div>
        {messages.length > 0 && !busy && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="mt-1 text-muted-foreground"
            onClick={() => setMessages([])}
          >
            {t("chat.clear")}
          </Button>
        )}
      </form>
    </div>
  )
}
