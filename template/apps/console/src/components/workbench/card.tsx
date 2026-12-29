import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@app/ui/components/card"
import { Skeleton } from "@app/ui/components/skeleton"
import type { ReactNode } from "react"
import { ErrorState } from "@/components/page"

/** Frame shared by the workbench's cards */
export const WorkbenchCard = ({
  title,
  description,
  action,
  children,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}) => (
  <Card size="sm">
    <CardHeader className="border-b">
      <CardTitle>
        <h3>{title}</h3>
      </CardTitle>
      {description && <CardDescription className="text-xs">{description}</CardDescription>}
      {action && <CardAction>{action}</CardAction>}
    </CardHeader>
    <CardContent>{children}</CardContent>
  </Card>
)

/** Loading, error and empty states of a list inside a card */
export function CardList<T>({
  query: { data, error, refetch },
  empty,
  children,
}: {
  query: { data?: T[]; error: unknown; refetch: () => unknown }
  empty: ReactNode
  children: (items: T[]) => ReactNode
}) {
  if (error && !data) return <ErrorState error={error} retry={() => void refetch()} />
  if (!data)
    return (
      <div className="flex flex-col gap-2">
        {[1, 2, 3].map((n) => (
          <Skeleton key={n} className="h-7 w-full" />
        ))}
      </div>
    )
  return data.length ? (
    children(data)
  ) : (
    <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>
  )
}
