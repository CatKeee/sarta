import type { ApiOutputs } from "@app/contract"
import { Button } from "@app/ui/components/button"
import { Card } from "@app/ui/components/card"
import { Checkbox } from "@app/ui/components/checkbox"
import { Input } from "@app/ui/components/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@app/ui/components/tabs"
import { cn } from "@app/ui/lib/utils"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PlusIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { useTranslations } from "use-intl"
import { RowMenu } from "@/components/row-menu"
import { api } from "@/lib/api"
import { CardList } from "./card.tsx"

type Todo = ApiOutputs["admin"]["workbench"]["todos"][number]

const tabs = ["all", "open", "done"] as const

/** Only the signed-in person sees these, so there is nothing to share or assign here */
export function TodoCard() {
  const t = useTranslations("workbench.todos")
  const query = useQuery(api.admin.workbench.todos.queryOptions())
  const [tab, setTab] = useState<(typeof tabs)[number]>("all")
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState("")
  const add = useMutation(api.admin.workbench.addTodo.mutationOptions({ onSuccess: () => setTitle("") }))
  const clear = useMutation(api.admin.workbench.clearDone.mutationOptions())
  const all = query.data ?? []
  const lists = { all, open: all.filter((todo) => !todo.done), done: all.filter((todo) => todo.done) }
  return (
    <Card size="sm" className="gap-0 py-0">
      <h3 className="sr-only">{t("title")}</h3>
      <Tabs value={tab} onValueChange={(next) => setTab(next as typeof tab)} className="gap-0">
        <div className="flex items-center gap-1 border-b pr-2 pl-3">
          <TabsList variant="line" className="mr-auto h-10! gap-3 px-0">
            {tabs.map((name) => (
              <TabsTrigger
                key={name}
                value={name}
                className="flex-none px-0 group-data-horizontal/tabs:after:bottom-[-4px]"
              >
                {t(`tabs.${name}`, { count: lists[name].length })}
              </TabsTrigger>
            ))}
          </TabsList>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("add")}
            title={t("add")}
            aria-expanded={adding}
            onClick={() => setAdding(!adding)}
          >
            <PlusIcon />
          </Button>
          <RowMenu
            actions={[
              {
                label: t("clearDone"),
                hidden: !lists.done.length,
                destructive: true,
                onClick: () => clear.mutate({}),
              },
            ]}
          />
        </div>
        {adding && (
          <form
            className="flex gap-2 border-b p-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (title.trim() && !add.isPending) add.mutate({ title })
            }}
          >
            <Input
              autoFocus
              aria-label={t("placeholder")}
              placeholder={t("placeholder")}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            />
            <Button type="submit" disabled={!title.trim() || add.isPending}>
              {t("save")}
            </Button>
          </form>
        )}
        <TabsContent value={tab} className="px-3 py-2">
          <CardList query={{ ...query, data: query.data && lists[tab] }} empty={t(`empty.${tab}`)}>
            {(items) => (
              <ul className="-mx-1.5 max-h-60 overflow-y-auto">
                {items.map((todo) => (
                  <TodoRow key={todo.id} todo={todo} />
                ))}
              </ul>
            )}
          </CardList>
        </TabsContent>
      </Tabs>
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
    <li className="group/todo flex items-start gap-2.5 rounded-md px-1.5 py-1.5 focus-within:bg-muted hover:bg-muted">
      <Checkbox
        // A dashed circle until it is done
        className="mt-1 rounded-full not-data-checked:border-dashed not-data-checked:border-muted-foreground/60"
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
