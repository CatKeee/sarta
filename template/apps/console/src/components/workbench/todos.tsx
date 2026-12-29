import type { ApiOutputs } from "@app/contract"
import { Button } from "@app/ui/components/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@app/ui/components/card"
import { Checkbox } from "@app/ui/components/checkbox"
import { Input } from "@app/ui/components/input"
import { Skeleton } from "@app/ui/components/skeleton"
import { cn } from "@app/ui/lib/utils"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PlusIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { useTranslations } from "use-intl"
import { ErrorState } from "@/components/page"
import { api } from "@/lib/api"

type Todo = ApiOutputs["admin"]["workbench"]["todos"][number]

/** Only the signed-in person sees these, so there is nothing to share or assign here */
export function TodoCard({ className }: { className?: string }) {
  const t = useTranslations("workbench.todos")
  const { data, error, refetch } = useQuery(api.admin.workbench.todos.queryOptions())
  const [title, setTitle] = useState("")
  const add = useMutation(api.admin.workbench.addTodo.mutationOptions({ onSuccess: () => setTitle("") }))
  const clear = useMutation(api.admin.workbench.clearDone.mutationOptions())
  const open = data?.filter((todo) => !todo.done).length ?? 0
  return (
    <Card size="sm" className={className}>
      <CardHeader>
        <CardTitle>
          <h3>
            {t("title")}
            {open > 0 && <span className="ml-2 text-muted-foreground tabular-nums">{open}</span>}
          </h3>
        </CardTitle>
        {data?.some((todo) => todo.done) && (
          <CardAction>
            <Button variant="ghost" size="sm" disabled={clear.isPending} onClick={() => clear.mutate({})}>
              {t("clearDone")}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (title.trim() && !add.isPending) add.mutate({ title })
          }}
        >
          <Input
            aria-label={t("placeholder")}
            placeholder={t("placeholder")}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Button
            type="submit"
            variant="outline"
            size="icon"
            aria-label={t("add")}
            disabled={!title.trim() || add.isPending}
          >
            <PlusIcon />
          </Button>
        </form>
        {error && !data ? (
          <ErrorState error={error} retry={() => void refetch()} />
        ) : !data ? (
          <Skeleton className="h-32 w-full" />
        ) : data.length ? (
          <ul className="-mx-2 max-h-96 overflow-y-auto">
            {data.map((todo) => (
              <TodoRow key={todo.id} todo={todo} />
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-muted-foreground">{t("empty")}</p>
        )}
      </CardContent>
    </Card>
  )
}

function TodoRow({ todo }: { todo: Todo }) {
  const t = useTranslations("workbench.todos")
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<string>()
  const update = useMutation(
    api.admin.workbench.updateTodo.mutationOptions({
      // Without this the old state would show for a moment, until the list has reloaded
      onSuccess: (saved) =>
        queryClient.setQueryData(api.admin.workbench.todos.queryKey(), (list) =>
          list?.map((item) => (item.id === saved.id ? saved : item)),
        ),
    }),
  )
  const remove = useMutation(api.admin.workbench.removeTodo.mutationOptions())
  const { title, done } = { ...todo, ...(update.isPending && update.variables) }
  const rename = () => {
    const next = draft?.trim()
    setDraft(undefined)
    if (next && next !== todo.title) update.mutate({ id: todo.id, title: next })
  }
  return (
    <li className="group/todo flex items-start gap-2.5 rounded-md px-2 py-1.5 focus-within:bg-muted hover:bg-muted">
      <Checkbox
        className="mt-1"
        aria-label={title}
        checked={done}
        onCheckedChange={(next) => update.mutate({ id: todo.id, done: next })}
      />
      {draft === undefined ? (
        <button
          type="button"
          title={t("rename")}
          className={cn(
            "min-w-0 flex-1 rounded-sm text-left leading-6 wrap-anywhere outline-none focus-visible:ring-2 focus-visible:ring-ring",
            done && "text-muted-foreground line-through",
          )}
          onClick={() => setDraft(title)}
        >
          {title}
        </button>
      ) : (
        <Input
          autoFocus
          aria-label={t("rename")}
          className="h-6 flex-1 bg-background"
          maxLength={200}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={rename}
          onKeyDown={(e) => {
            // Enter also confirms a word in Chinese and Japanese input methods
            if (e.key === "Enter" && !e.nativeEvent.isComposing) rename()
            if (e.key === "Escape") setDraft(undefined)
          }}
        />
      )}
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={t("remove", { title })}
        className="text-muted-foreground group-focus-within/todo:opacity-100 group-hover/todo:opacity-100 pointer-fine:opacity-0"
        disabled={remove.isPending}
        onClick={() => remove.mutate({ id: todo.id })}
      >
        <XIcon />
      </Button>
    </li>
  )
}
