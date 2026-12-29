import { DateRangePicker } from "@app/ui/blocks/date-picker"
import { SimpleSelect, type Option } from "@app/ui/blocks/fields"
import { ScrollPane } from "@app/ui/blocks/scroll-pane"
import { Badge } from "@app/ui/components/badge"
import { Button } from "@app/ui/components/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@app/ui/components/drawer"
import { Empty, EmptyHeader, EmptyTitle } from "@app/ui/components/empty"
import { Input } from "@app/ui/components/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@app/ui/components/input-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@app/ui/components/select"
import { Skeleton } from "@app/ui/components/skeleton"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@app/ui/components/table"
import { useIsMobile } from "@app/ui/hooks/use-mobile"
import { cn } from "@app/ui/lib/utils"
import type { UseQueryResult } from "@tanstack/react-query"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  EllipsisIcon,
  FunnelXIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react"
import { useTranslations } from "use-intl"
import { z } from "zod"
import { endOfDay, startOfDay, toDay } from "@/lib/format"
import { ErrorState, PageFooter } from "./page.tsx"

const pageSizes = [20, 50, 100]
/** List filters live in the URL, so they survive a refresh, can be shared and work with the back button */
export const listSearch = z.object({
  page: z.int().min(1).optional().catch(undefined),
  pageSize: z.literal(pageSizes).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
})
/** Add to listSearch for a list with a periodFilter: listSearch.extend({ ...periodSearch }) */
export const periodSearch = {
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
}
/** Add to listSearch for a page whose "New" dialog can be opened by a link, and call useCreateLink */
export const createSearch = { create: z.literal(true).optional().catch(undefined) }
/** /roles?create=true opens the form. The address forgets it right away, so a refresh or going back doesn't open it again */
export function useCreateLink(open: () => void, allowed: boolean) {
  const { create } = useSearch({ strict: false })
  const navigate = useNavigate()
  const latest = useRef(open)
  useEffect(() => {
    latest.current = open
  })
  useEffect(() => {
    if (!create) return
    void navigate({ to: ".", search: (s) => ({ ...s, create: undefined }), replace: true })
    if (allowed) latest.current()
  }, [create, allowed, navigate])
}
interface Days {
  from?: string
  to?: string
}
/** The days in the URL as moments for the API, or nothing */
export const periodInput = ({ from, to }: Days) =>
  from && to ? { from: startOfDay(from), to: endOfDay(to) } : {}

/** One entry of a FilterBar. choiceFilter and periodFilter make the usual ones */
export interface Filter {
  label: string
  /** It narrows the list right now. The phone layout shows how many do */
  active: boolean
  control: ReactNode
}
/** Pick one value; undefined means all */
export const choiceFilter = <T extends string>(
  label: string,
  value: T | undefined,
  options: Option<T>[],
  onChange: (value: T | undefined) => void,
): Filter => ({
  label,
  active: value !== undefined,
  control: (
    <Choice label={label} value={value} options={options} onChange={(v) => onChange(v as T | undefined)} />
  ),
})
export const periodFilter = (
  label: string,
  days: Days,
  onChange: (days: Days) => void,
  /** Later days can be chosen as well */
  future = false,
): Filter => {
  const { from, to } = periodInput(days)
  return {
    label,
    active: !!from,
    control: (
      <DateRangePicker
        aria-label={label}
        placeholder={label}
        only={future ? undefined : "past"}
        value={from && to && { from, to }}
        onChange={(r) => onChange({ from: r && toDay(r.from), to: r && toDay(r.to) })}
      />
    ),
  }
}

const ALL = "*"
/**
 * Shows its name next to the value: several filters side by side would otherwise all just say "All".
 * The drawer on phones has the name above it already
 */
function Choice({
  label,
  value = ALL,
  options,
  onChange,
}: {
  label: string
  value?: string
  options: Option<string>[]
  onChange: (value: string | undefined) => void
}) {
  const items = [{ value: ALL, label: useTranslations("common")("all") }, ...options]
  const text = items.find((o) => o.value === value)?.label ?? value
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(v) => onChange(v === ALL || v === null ? undefined : v)}
    >
      <SelectTrigger aria-label={`${label}: ${text}`} className="w-full md:w-fit md:max-w-60">
        <SelectValue>
          <span className="text-muted-foreground max-md:hidden">{label}</span>
          <span className="truncate">{text}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {items.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export interface Paging {
  page?: number
  pageSize?: number
  onChange: (next: { page?: number; pageSize?: number }) => void
}
type ListQuery = Pick<UseQueryResult, "isFetching" | "refetch">

/** The list's main button, at the end of its FilterBar. Phones have no room for the text, so only the icon shows there */
export const ListAction = ({
  icon = <PlusIcon />,
  children,
  ...props
}: ComponentProps<typeof Button> & { icon?: ReactNode }) => (
  <Button {...props}>
    {icon}
    <span className="max-md:sr-only">{children}</span>
  </Button>
)

/** Second row of a list page: search and filters on the left, buttons on the right. On phones the filters move into a drawer */
export function FilterBar({
  query,
  search,
  filters = [],
  filtered,
  onReset,
  actions,
}: {
  query: ListQuery
  /** Always visible */
  search?: ReactNode
  filters?: Filter[]
  /** Something, including the search, narrows the list, so "Reset" makes sense */
  filtered?: boolean
  onReset?: () => void
  /** Usually one <ListAction> */
  actions?: ReactNode
}) {
  const t = useTranslations("common")
  const mobile = useIsMobile()
  const active = filters.filter((f) => f.active).length
  const canReset = filtered && onReset
  return (
    <div className="flex shrink-0 items-start gap-2 px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 max-md:flex-nowrap">
        {search}
        {mobile
          ? filters.length > 0 && (
              <Drawer>
                <DrawerTrigger render={<Button variant="outline" />}>
                  <SlidersHorizontalIcon />
                  {t("filters")}
                  {active > 0 && <Badge variant="secondary">{active}</Badge>}
                </DrawerTrigger>
                <DrawerContent>
                  <DrawerHeader>
                    <DrawerTitle>{t("filters")}</DrawerTitle>
                  </DrawerHeader>
                  <div className="flex flex-col gap-4 p-4 *:[&>:last-child]:w-full">
                    {filters.map((f) => (
                      <div key={f.label} className="flex flex-col gap-2">
                        <span className="text-sm text-muted-foreground">{f.label}</span>
                        {f.control}
                      </div>
                    ))}
                  </div>
                  <DrawerFooter className="flex-row justify-end">
                    {canReset && (
                      <Button variant="ghost" onClick={onReset}>
                        {t("reset")}
                      </Button>
                    )}
                    <DrawerClose render={<Button />}>{t("close")}</DrawerClose>
                  </DrawerFooter>
                </DrawerContent>
              </Drawer>
            )
          : filters.map((f) => <div key={f.label}>{f.control}</div>)}
      </div>
      {!mobile && canReset && (
        <Button variant="outline" size="icon" aria-label={t("reset")} title={t("reset")} onClick={onReset}>
          <FunnelXIcon />
        </Button>
      )}
      <Button
        variant="outline"
        size="icon"
        aria-label={t("refresh")}
        title={t("refresh")}
        onClick={() => void query.refetch()}
      >
        <RefreshCwIcon className={cn(query.isFetching && "animate-spin")} />
      </Button>
      {actions}
    </div>
  )
}

export interface Column<T> {
  /** "actions" stays visible at the right edge while the table scrolls sideways */
  key: string
  header?: ReactNode
  cell: (row: T) => ReactNode
  className?: string
}
interface TableProps<T> {
  query: UseQueryResult<{ items: T[]; total: number }>
  columns: Column<T>[]
  /** Leave out for lists that are always complete */
  paging?: Paging
  /** Whether filters are active, which decides the empty-state text */
  filtered?: boolean
  empty?: ReactNode
}

/**
 * Rows of a list page. Fills the space left in <Page>: rows scroll under a fixed header row, pagination stays below.
 * On phones each row becomes a card built from the same columns: the first is its title, the rest are labelled lines.
 */
export function DataTable<T extends { id: string }>({
  query,
  columns,
  paging,
  filtered,
  empty,
}: TableProps<T>) {
  const t = useTranslations("common")
  const mobile = useIsMobile()
  const { data } = query
  // Needs a solid background to cover what scrolls beneath it. Taken from the row, so the two always change together
  const pinned = (key: string) => key === "actions" && "sticky right-0 bg-inherit"
  return (
    <ListArea query={query} paging={paging} filtered={filtered} empty={empty}>
      {mobile ? (
        <ul className="divide-y">
          {data
            ? data.items.map((row) => <RowCard key={row.id} row={row} columns={columns} />)
            : Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="flex flex-col gap-2 p-4">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-full" />
                </li>
              ))}
        </ul>
      ) : (
        <div className="px-4 pb-3">
          {/* No line under the last row: the footer already has one */}
          <table className="w-full border-separate border-spacing-0 text-sm [&_td]:h-[45px] [&_td]:border-b [&_tr:last-child>td]:border-b-0">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {columns.map((c) => (
                  <TableHead
                    key={c.key}
                    // The bar is a layer of its own: rows scrolling past must not show through its round corners
                    className={cn(
                      "sticky top-0 z-10 bg-background before:absolute before:inset-0 before:-z-10 before:bg-muted first:before:rounded-tl-lg last:before:rounded-tr-lg",
                      c.key === "actions" && "right-0 z-20",
                      c.className,
                    )}
                  >
                    {c.header ?? (c.key === "actions" && t("actions"))}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data
                ? data.items.map((row) => (
                    <TableRow
                      key={row.id}
                      className="bg-background hover:bg-muted has-aria-expanded:bg-muted"
                    >
                      {columns.map((c) => (
                        <TableCell key={c.key} className={cn(pinned(c.key), c.className)}>
                          {c.cell(row)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : Array.from({ length: 10 }, (_, i) => (
                    <TableRow key={i}>
                      {columns.map((c) => (
                        <TableCell key={c.key}>
                          <Skeleton className="h-5 w-full max-w-32" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
            </TableBody>
          </table>
        </div>
      )}
    </ListArea>
  )
}

function RowCard<T>({ row, columns }: { row: T; columns: Column<T>[] }) {
  const [title, ...rest] = columns.filter((c) => c.key !== "actions")
  const actions = columns.find((c) => c.key === "actions")
  return (
    <li className="flex flex-col gap-2 p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">{title?.cell(row)}</div>
        {actions?.cell(row)}
      </div>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5">
        {rest.map((c) => (
          <div key={c.key} className="contents">
            <dt className="text-muted-foreground">{c.header}</dt>
            <dd className="flex min-w-0 justify-end text-right break-words">{c.cell(row)}</dd>
          </div>
        ))}
      </dl>
    </li>
  )
}

/** The scrolling part and the pagination of a list. Use it directly when rows aren't a table; show skeletons while there is no data */
export function ListArea({
  query,
  paging,
  filtered,
  empty,
  children,
}: Omit<TableProps<never>, "columns" | "query"> & {
  query: UseQueryResult<{ items: unknown[]; total: number }>
  children: ReactNode
}) {
  const t = useTranslations("common")
  const { data, error, isPlaceholderData } = query
  const { page = 1, pageSize = pageSizes[0]!, onChange } = paging ?? {}
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize))
  // Deleting the last row of the last page would otherwise leave an empty page
  const beyond = !!data && !isPlaceholderData && page > pages
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  })
  useEffect(() => {
    if (beyond) latest.current?.({ page: pages })
  }, [beyond, pages])
  return (
    <>
      <ScrollPane
        busy={isPlaceholderData || !data}
        // Quick answers replace the rows without a flicker; only slow ones dim them first
        className={cn(isPlaceholderData && "opacity-60 transition-opacity delay-200")}
      >
        {error && !data ? (
          <ErrorState error={error} retry={() => void query.refetch()} />
        ) : data && !data.items.length ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{filtered ? t("noResults") : (empty ?? t("empty"))}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          children
        )}
      </ScrollPane>
      <PageFooter className="text-xs text-muted-foreground">
        <span className="tabular-nums">{data && t("total", { count: data.total })}</span>
        {onChange && data && (
          <>
            <SimpleSelect
              aria-label={t("rowsPerPage")}
              className="max-sm:hidden"
              value={String(pageSize)}
              onChange={(v) => onChange({ page: undefined, pageSize: Number(v) })}
              options={pageSizes.map((n) => ({ value: String(n), label: t("pageSize", { size: n }) }))}
            />
            <Pages page={Math.min(page, pages)} pages={pages} onChange={(next) => onChange({ page: next })} />
          </>
        )}
      </PageFooter>
    </>
  )
}

/** First, last and the pages around the current one. The count stays the same, so buttons don't move while paging */
function pageItems(page: number, pages: number): (number | "start" | "end")[] {
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
  if (pages <= 7) return range(1, pages)
  if (page <= 4) return [...range(1, 5), "end", pages]
  if (page >= pages - 3) return [1, "start", ...range(pages - 4, pages)]
  return [1, "start", page - 1, page, page + 1, "end", pages]
}

function Pages({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  const t = useTranslations("common")
  const [text, setText] = useState("")
  const jump = () => {
    const next = Math.min(Math.max(Number(text), 1), pages)
    if (text && next !== page) onChange(next)
    setText("")
  }
  return (
    <nav
      aria-label={t("pagination")}
      className="ml-auto flex items-center gap-1 text-foreground tabular-nums"
    >
      <Button variant="ghost" disabled={page <= 1} aria-label={t("prev")} onClick={() => onChange(page - 1)}>
        <ChevronLeftIcon />
        <span className="max-lg:hidden">{t("prev")}</span>
      </Button>
      <span className="px-1 sm:hidden">{t("page", { page, pages })}</span>
      {pageItems(page, pages).map((item) =>
        typeof item === "number" ? (
          <Button
            key={item}
            variant={item === page ? "outline" : "ghost"}
            className="min-w-8 px-1.5 max-sm:hidden"
            aria-label={t("goToPage", { page: item })}
            aria-current={item === page ? "page" : undefined}
            onClick={() => item !== page && onChange(item)}
          >
            {item}
          </Button>
        ) : (
          <EllipsisIcon key={item} aria-hidden className="mx-2 size-4 max-sm:hidden" />
        ),
      )}
      <Button
        variant="ghost"
        disabled={page >= pages}
        aria-label={t("next")}
        onClick={() => onChange(page + 1)}
      >
        <span className="max-lg:hidden">{t("next")}</span>
        <ChevronRightIcon />
      </Button>
      {pages > 1 && (
        <label className="ml-2 flex items-center gap-2 text-muted-foreground max-md:hidden">
          {t.rich("jump", {
            input: () => (
              <Input
                key="input"
                value={text}
                inputMode="numeric"
                aria-label={t("pageNumber")}
                className="w-12 px-1 text-center text-foreground"
                onChange={(e) => setText(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => e.key === "Enter" && jump()}
                onBlur={jump}
              />
            ),
          })}
        </label>
      )}
    </nav>
  )
}

/** Searches 300ms after typing stops */
export function SearchInput({
  value = "",
  onChange,
  placeholder,
}: {
  value?: string
  onChange: (value: string | undefined) => void
  placeholder: string
}) {
  const [text, setText] = useState(value)
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  })
  const sent = useRef(value)
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value
      setText(value)
    }
  }, [value])
  useEffect(() => {
    if (text === sent.current) return
    const timer = setTimeout(() => {
      sent.current = text
      latest.current(text || undefined)
    }, 300)
    return () => clearTimeout(timer)
  }, [text])
  return (
    <InputGroup className="min-w-0 flex-1 md:w-64 md:flex-none">
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </InputGroup>
  )
}
