import type { ReactNode } from "react"

/** Opening of every public page except the home page */
export const PageHeader = ({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children?: ReactNode
}) => (
  <header className="flex flex-col items-start gap-4">
    <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{title}</h1>
    {description && <p className="max-w-2xl text-lg text-pretty text-muted-foreground">{description}</p>}
    {children}
  </header>
)
